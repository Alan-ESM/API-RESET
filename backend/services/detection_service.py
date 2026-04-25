import time
from typing import Any, Dict, Optional

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from repositories.detection_repository import create_detection
from services.ai_service import ai_service
from utils.image_utils import (
    decode_image_bytes,
    preprocess_for_analysis,
    validate_image_size,
)


def run_detection(
    db: Session,
    image_bytes: bytes,
    user_id: int,
    bill_value: Optional[int] = None,
) -> Dict[str, Any]:
    start_time = time.time()

    if not image_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Aucune image recue pour l'analyse",
        )

    if not validate_image_size(image_bytes, max_mb=10.0):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Image trop volumineuse (max 10 MB)",
        )

    try:
        img = decode_image_bytes(image_bytes)
        img_gray, img_hsv, img_resized = preprocess_for_analysis(img)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Image invalide : {exc}",
        ) from exc

    opencv_score, opencv_details, roi_bounds = ai_service.analyze_opencv(img_gray, img_resized)
    bill_detected = bool(opencv_details.get("bill_detected"))
    cnn_score, cnn_details = ai_service.analyze_cnn(img_resized, roi_bounds, bill_detected)
    color_score, color_details = ai_service.analyze_color(img_hsv, roi_bounds, bill_detected)
    capture_feedback = ai_service.assess_capture_quality(
        img_gray=img_gray,
        roi_bounds=roi_bounds,
        bill_detected=bill_detected,
        roi_source=str(opencv_details.get("roi_source", "none")),
    )

    final_score, is_authentic, rejection_reason = ai_service.compute_final_score(
        opencv_score,
        cnn_score,
        color_score,
        bill_detected,
        capture_feedback,
    )

    processing_time_ms = round((time.time() - start_time) * 1000, 2)

    detection = create_detection(
        db=db,
        user_id=user_id,
        is_authentic=is_authentic,
        confidence_score=final_score,
        bill_value=bill_value,
        currency="XAF",
        rejection_reason=rejection_reason,
        opencv_score=opencv_score,
        cnn_score=cnn_score,
        color_score=color_score,
        processing_time_ms=processing_time_ms,
    )

    return {
        "detection_id": detection.id,
        "verdict": "AUTHENTIQUE" if is_authentic else "FAUX BILLET",
        "is_authentic": is_authentic,
        "confidence_score": final_score,
        "confidence_percent": f"{final_score * 100:.4f}%",
        "processing_time_ms": processing_time_ms,
        "bill_info": {
            "value": bill_value,
            "currency": "XAF",
        },
        "analysis_details": {
            "opencv": {
                "score": opencv_score,
                **opencv_details,
            },
            "cnn": {
                "score": cnn_score,
                **cnn_details,
            },
            "color": {
                "score": color_score,
                **color_details,
            },
        },
        "rejection_reason": rejection_reason,
        "capture_feedback": capture_feedback,
        "timestamp": detection.created_at.isoformat() if detection.created_at else None,
    }
