# backend/models/detection.py

from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, Text, ForeignKey
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship
from config import Base


class Detection(Base):
    """
    Table 'detections' — stocke chaque analyse de billet effectuée.
    Liée à la table 'users' via user_id (clé étrangère).
    """
    __tablename__ = "detections"

    id              = Column(Integer, primary_key=True, index=True, autoincrement=True)
    user_id         = Column(Integer, ForeignKey("users.id"), nullable=False)

    # ── Informations sur le billet ──
    bill_value      = Column(Integer, nullable=True)        # Ex: 1000, 5000, 10000 FCFA
    currency        = Column(String(10), default="XAF")     # Franc CFA

    # ── Résultats de l'analyse ──
    is_authentic    = Column(Boolean, nullable=False)        # True = authentique, False = faux
    confidence_score = Column(Float, nullable=False)         # Score 0.0 → 1.0 (ex: 0.999)
    rejection_reason = Column(Text, nullable=True)           # Raison du rejet si faux billet

    # ── Détails des couches d'analyse ──
    opencv_score    = Column(Float, nullable=True)           # Score couche OpenCV
    cnn_score       = Column(Float, nullable=True)           # Score couche Deep Learning
    color_score     = Column(Float, nullable=True)           # Score analyse colorimétrique

    # ── Métadonnées ──
    image_path      = Column(String(255), nullable=True)     # Chemin image stockée
    processing_time_ms = Column(Float, nullable=True)        # Temps de traitement en ms
    created_at      = Column(DateTime(timezone=True), server_default=func.now())

    # Relation ORM vers User
    user = relationship("User", backref="detections")

    def __repr__(self):
        status = "AUTHENTIQUE" if self.is_authentic else "FAUX"
        return f"<Detection(id={self.id}, statut='{status}', score={self.confidence_score})>"