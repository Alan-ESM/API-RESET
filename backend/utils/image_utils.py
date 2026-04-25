# backend/utils/image_utils.py

import cv2
import numpy as np
from PIL import Image
import io
import base64
import hashlib
from typing import Tuple


def decode_image_bytes(image_bytes: bytes) -> np.ndarray:
    """
    Convertit des bytes bruts en image OpenCV (numpy array BGR).
    """
    np_arr = np.frombuffer(image_bytes, np.uint8)
    img = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("Image illisible ou format non supporté")
    return img


def resize_image(img: np.ndarray, width: int = 800) -> np.ndarray:
    """
    Redimensionne l'image en conservant le ratio hauteur/largeur.
    """
    h, w = img.shape[:2]
    ratio = width / w
    new_h = int(h * ratio)
    return cv2.resize(img, (width, new_h), interpolation=cv2.INTER_AREA)


def compute_image_hash(image_bytes: bytes) -> str:
    """
    Calcule le hash SHA-256 d'une image pour vérifier son intégrité.
    Utilisé dans les scripts Pre-request Postman.
    """
    return hashlib.sha256(image_bytes).hexdigest()


def image_to_base64(img: np.ndarray) -> str:
    """
    Encode une image OpenCV en base64 string (pour les réponses JSON).
    """
    _, buffer = cv2.imencode(".jpg", img)
    return base64.b64encode(buffer).decode("utf-8")


def validate_image_size(image_bytes: bytes, max_mb: float = 10.0) -> bool:
    """
    Vérifie que l'image ne dépasse pas la taille maximale autorisée.
    """
    size_mb = len(image_bytes) / (1024 * 1024)
    return size_mb <= max_mb


def preprocess_for_analysis(img: np.ndarray) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
    """
    Prépare l'image pour les 3 couches d'analyse :
    - Retourne (img_gray, img_hsv, img_resized)
    
    img_gray  → pour OpenCV (contours, géométrie, textes)
    img_hsv   → pour l'analyse colorimétrique
    img_resized → pour le CNN
    """
    img_resized = resize_image(img, width=800)
    img_gray    = cv2.cvtColor(img_resized, cv2.COLOR_BGR2GRAY)
    img_hsv     = cv2.cvtColor(img_resized, cv2.COLOR_BGR2HSV)

    return img_gray, img_hsv, img_resized


def detect_blur(img_gray: np.ndarray) -> float:
    """
    Mesure la netteté de l'image via la variance du Laplacien.
    Une valeur < 100 indique une image floue (mauvaise qualité).
    Retourne le score de netteté (float).
    """
    return float(cv2.Laplacian(img_gray, cv2.CV_64F).var())