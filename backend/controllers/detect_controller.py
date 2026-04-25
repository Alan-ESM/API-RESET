from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from config import get_db
from models.user import User
from services.auth_service import get_current_user
from services.detection_service import run_detection

router = APIRouter()
ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/jpg", "image/png", "image/webp"}


@router.post("/detect", summary="Analyser un billet")
async def detect_bill(
    image: UploadFile = File(..., description="Photo du billet (JPG, PNG, max 10MB)"),
    bill_value: Optional[int] = Form(None, description="Valeur du billet en FCFA"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if image.content_type and image.content_type.lower() not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Format image non supporte. Utilisez JPG, PNG ou WEBP.",
        )

    image_bytes = await image.read()

    return run_detection(
        db=db,
        image_bytes=image_bytes,
        user_id=current_user.id,
        bill_value=bill_value,
    )
