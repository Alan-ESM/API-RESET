# backend/repositories/detection_repository.py

from sqlalchemy.orm import Session
from models.detection import Detection
from typing import List, Optional


def create_detection(
    db: Session,
    user_id: int,
    is_authentic: bool,
    confidence_score: float,
    bill_value: Optional[int] = None,
    currency: str = "XAF",
    rejection_reason: Optional[str] = None,
    opencv_score: Optional[float] = None,
    cnn_score: Optional[float] = None,
    color_score: Optional[float] = None,
    image_path: Optional[str] = None,
    processing_time_ms: Optional[float] = None,
) -> Detection:
    """
    Enregistre un résultat d'analyse en base de données.
    """
    detection = Detection(
        user_id=user_id,
        bill_value=bill_value,
        currency=currency,
        is_authentic=is_authentic,
        confidence_score=confidence_score,
        rejection_reason=rejection_reason,
        opencv_score=opencv_score,
        cnn_score=cnn_score,
        color_score=color_score,
        image_path=image_path,
        processing_time_ms=processing_time_ms,
    )
    db.add(detection)
    db.commit()
    db.refresh(detection)
    return detection


def get_detections_by_user(
    db: Session,
    user_id: int,
    skip: int = 0,
    limit: int = 20
) -> List[Detection]:
    """
    Récupère l'historique des analyses d'un utilisateur (avec pagination).
    Triées de la plus récente à la plus ancienne.
    """
    return (
        db.query(Detection)
        .filter(Detection.user_id == user_id)
        .order_by(Detection.created_at.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )


def get_detection_by_id(db: Session, detection_id: int) -> Optional[Detection]:
    """Récupère une détection spécifique par son ID."""
    return db.query(Detection).filter(Detection.id == detection_id).first()


def count_detections_by_user(db: Session, user_id: int) -> int:
    """Compte le nombre total d'analyses effectuées par un utilisateur."""
    return db.query(Detection).filter(Detection.user_id == user_id).count()


def get_all_detections(db: Session, skip: int = 0, limit: int = 100) -> List[Detection]:
    """Récupère toutes les détections (admin seulement)."""
    return (
        db.query(Detection)
        .order_by(Detection.created_at.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )