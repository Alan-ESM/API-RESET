# backend/controllers/history_controller.py

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from config import get_db
from services.auth_service import get_current_user
from repositories.detection_repository import (
    get_detections_by_user,
    get_detection_by_id,
    count_detections_by_user
)
from models.user import User
from fastapi import HTTPException, status

router = APIRouter()


@router.get("/history", summary="Historique des analyses")
def get_history(
    skip: int = Query(0, ge=0, description="Nombre d'éléments à ignorer (pagination)"),
    limit: int = Query(20, ge=1, le=100, description="Nombre max de résultats"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Retourne l'historique des analyses de billets de l'utilisateur connecté.
    
    **Requiert** : Header `Authorization: Bearer <token>`
    
    Supporte la **pagination** via `skip` et `limit`.
    """
    detections = get_detections_by_user(db, current_user.id, skip=skip, limit=limit)
    total = count_detections_by_user(db, current_user.id)

    return {
        "total": total,
        "page": {
            "skip": skip,
            "limit": limit,
            "count": len(detections)
        },
        "detections": [
            {
                "id": d.id,
                "verdict": "AUTHENTIQUE" if d.is_authentic else "FAUX BILLET",
                "is_authentic": d.is_authentic,
                "confidence_score": d.confidence_score,
                "confidence_percent": f"{d.confidence_score * 100:.4f}%",
                "bill_value": d.bill_value,
                "currency": d.currency,
                "rejection_reason": d.rejection_reason,
                "processing_time_ms": d.processing_time_ms,
                "created_at": d.created_at.isoformat() if d.created_at else None,
            }
            for d in detections
        ]
    }


@router.get("/history/{detection_id}", summary="Détail d'une analyse")
def get_detection_detail(
    detection_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Retourne le détail complet d'une analyse spécifique.
    
    **Requiert** : Header `Authorization: Bearer <token>`
    L'utilisateur ne peut accéder qu'à ses propres analyses.
    """
    detection = get_detection_by_id(db, detection_id)

    if not detection:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Analyse #{detection_id} introuvable"
        )

    # Sécurité : l'utilisateur ne peut voir que ses propres analyses
    if detection.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Accès refusé — cette analyse ne vous appartient pas"
        )

    return {
        "id": detection.id,
        "verdict": "AUTHENTIQUE" if detection.is_authentic else "FAUX BILLET",
        "is_authentic": detection.is_authentic,
        "confidence_score": detection.confidence_score,
        "confidence_percent": f"{detection.confidence_score * 100:.4f}%",
        "bill_info": {
            "value": detection.bill_value,
            "currency": detection.currency
        },
        "scores_by_layer": {
            "opencv": detection.opencv_score,
            "cnn": detection.cnn_score,
            "color": detection.color_score
        },
        "rejection_reason": detection.rejection_reason,
        "processing_time_ms": detection.processing_time_ms,
        "created_at": detection.created_at.isoformat() if detection.created_at else None
    }