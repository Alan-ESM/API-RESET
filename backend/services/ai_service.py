from typing import Dict, List, Optional, Tuple

import cv2
import numpy as np

from config import CONFIDENCE_THRESHOLD


class AIService:
    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
            cls._instance._initialized = False
        return cls._instance

    def __init__(self):
        if self._initialized:
            return

        self.CONFIDENCE_THRESHOLD = min(max(CONFIDENCE_THRESHOLD, 0.68), 0.95)
        self.OPENCV_WEIGHT = 0.34
        self.CNN_WEIGHT = 0.38
        self.COLOR_WEIGHT = 0.28
        self._initialized = True

    @staticmethod
    def _crop_roi(img: np.ndarray, bounds: Optional[Tuple[int, int, int, int]]) -> np.ndarray:
        if not bounds:
            return img

        x, y, w, h = bounds
        return img[y : y + h, x : x + w]

    @staticmethod
    def _normalized_entropy(img_gray: np.ndarray) -> float:
        hist = cv2.calcHist([img_gray], [0], None, [256], [0, 256]).flatten()
        hist_sum = hist.sum()
        if hist_sum <= 0:
            return 0.0

        prob = hist / hist_sum
        prob = prob[prob > 0]
        entropy = float(-np.sum(prob * np.log2(prob)))
        return entropy / 8.0

    @staticmethod
    def _build_center_bounds(image_shape: Tuple[int, int]) -> Tuple[int, int, int, int]:
        height, width = image_shape
        target_width = int(width * 0.72)
        target_height = int(target_width / 1.8)

        max_height = int(height * 0.72)
        if target_height > max_height:
            target_height = max_height
            target_width = int(target_height * 1.8)

        x = max((width - target_width) // 2, 0)
        y = max((height - target_height) // 2, 0)
        return x, y, target_width, target_height

    def analyze_opencv(
        self, img_gray: np.ndarray, img_original: np.ndarray
    ) -> Tuple[float, dict, Optional[Tuple[int, int, int, int]]]:
        details: Dict[str, object] = {}

        blur_score = float(cv2.Laplacian(img_gray, cv2.CV_64F).var())
        details["blur_score"] = round(blur_score, 2)
        if blur_score < 55:
            return 0.12, {**details, "bill_detected": False, "reject_reason": "Image trop floue"}, None

        edges = cv2.Canny(img_gray, 45, 140)
        contour_density = float(np.sum(edges > 0)) / edges.size
        details["contour_density"] = round(contour_density, 4)

        image_area = img_gray.shape[0] * img_gray.shape[1]
        contours, _ = cv2.findContours(edges, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

        best_bounds: Optional[Tuple[int, int, int, int]] = None
        best_candidate_score = 0.0
        best_fill_ratio = 0.0
        best_aspect_ratio = 0.0
        best_area_ratio = 0.0
        roi_source = "none"

        for cnt in contours:
            contour_area = cv2.contourArea(cnt)
            if contour_area < image_area * 0.06:
                continue

            perimeter = cv2.arcLength(cnt, True)
            if perimeter <= 0:
                continue

            approx = cv2.approxPolyDP(cnt, 0.02 * perimeter, True)
            x, y, w, h = cv2.boundingRect(approx)
            if h <= 0 or w <= 0:
                continue

            aspect_ratio = w / h
            area_ratio = (w * h) / image_area
            fill_ratio = contour_area / float(w * h)

            if not (1.25 <= aspect_ratio <= 2.45):
                continue
            if not (0.10 <= area_ratio <= 0.95):
                continue

            candidate_score = 0.0
            candidate_score += max(0.0, 1.0 - abs(aspect_ratio - 1.8) / 0.85) * 0.40
            candidate_score += max(0.0, 1.0 - abs(area_ratio - 0.35) / 0.35) * 0.30
            candidate_score += min(max(fill_ratio, 0.0), 1.0) * 0.30

            if candidate_score > best_candidate_score:
                best_candidate_score = candidate_score
                best_bounds = (x, y, w, h)
                best_fill_ratio = fill_ratio
                best_aspect_ratio = aspect_ratio
                best_area_ratio = area_ratio
                roi_source = "contour"

        probable_bill = best_bounds is not None

        if not probable_bill and blur_score >= 95 and 0.01 <= contour_density <= 0.26:
            best_bounds = self._build_center_bounds(img_gray.shape)
            best_candidate_score = 0.44
            best_aspect_ratio = best_bounds[2] / best_bounds[3]
            best_area_ratio = (best_bounds[2] * best_bounds[3]) / image_area
            best_fill_ratio = min(contour_density * 6.5, 0.8)
            probable_bill = True
            roi_source = "fallback-center"
            details["fallback_used"] = True

        details["rectangle_detected"] = roi_source == "contour"
        details["bill_detected"] = probable_bill
        details["candidate_score"] = round(best_candidate_score, 4)
        details["roi_source"] = roi_source

        if probable_bill:
            details["bill_aspect_ratio"] = round(best_aspect_ratio, 3)
            details["bill_area_ratio"] = round(best_area_ratio, 4)
            details["fill_ratio"] = round(best_fill_ratio, 4)

        opencv_score = 0.12
        if blur_score > 200:
            opencv_score += 0.18
        elif blur_score > 110:
            opencv_score += 0.10

        if 0.012 <= contour_density <= 0.24:
            opencv_score += 0.14

        if probable_bill:
            opencv_score += 0.12 if roi_source == "fallback-center" else 0.20
            opencv_score += min(best_candidate_score, 1.0) * 0.38

        opencv_score = min(max(opencv_score, 0.0), 1.0)
        details["opencv_score"] = round(opencv_score, 4)

        if not probable_bill:
            details["reject_reason"] = "Billet non detecte dans le cadre"

        return opencv_score, details, best_bounds

    def analyze_cnn(
        self, img: np.ndarray, roi_bounds: Optional[Tuple[int, int, int, int]], bill_detected: bool
    ) -> Tuple[float, dict]:
        details: Dict[str, object] = {}

        roi = self._crop_roi(img, roi_bounds)
        img_resized = cv2.resize(roi, (224, 224))
        gray_small = cv2.cvtColor(img_resized, cv2.COLOR_BGR2GRAY)
        img_float = img_resized.astype(np.float32) / 255.0

        channel_std = float(np.mean(np.std(img_float, axis=(0, 1))))
        grad_x = cv2.Sobel(gray_small.astype(np.float32), cv2.CV_64F, 1, 0, ksize=3)
        grad_y = cv2.Sobel(gray_small.astype(np.float32), cv2.CV_64F, 0, 1, ksize=3)
        gradient_magnitude = float(np.mean(np.sqrt(grad_x**2 + grad_y**2)))
        entropy_score = self._normalized_entropy(gray_small)

        details["channel_std"] = round(channel_std, 4)
        details["gradient_magnitude"] = round(gradient_magnitude, 4)
        details["texture_entropy"] = round(entropy_score, 4)

        cnn_score = 0.12
        cnn_score += min(channel_std / 0.18, 1.0) * 0.28
        cnn_score += min(gradient_magnitude / 38.0, 1.0) * 0.33
        cnn_score += min(entropy_score / 0.82, 1.0) * 0.27

        if not bill_detected:
            cnn_score *= 0.72
            details["reject_reason"] = "Billet peu exploitable pour l'analyse texture"
        elif gradient_magnitude < 7 or entropy_score < 0.30:
            cnn_score *= 0.62
            details["reject_reason"] = "Texture trop pauvre pour un billet"

        cnn_score = min(max(cnn_score, 0.0), 1.0)
        details["cnn_score"] = round(cnn_score, 4)
        return cnn_score, details

    def analyze_color(
        self, img_hsv: np.ndarray, roi_bounds: Optional[Tuple[int, int, int, int]], bill_detected: bool
    ) -> Tuple[float, dict]:
        details: Dict[str, object] = {}

        roi_hsv = self._crop_roi(img_hsv, roi_bounds)
        h_channel = roi_hsv[:, :, 0]
        s_channel = roi_hsv[:, :, 1]
        v_channel = roi_hsv[:, :, 2]

        h_std = float(np.std(h_channel))
        s_mean = float(np.mean(s_channel))
        s_std = float(np.std(s_channel))
        v_mean = float(np.mean(v_channel))
        v_std = float(np.std(v_channel))
        non_white_ratio = float(np.mean((s_channel > 24) & (v_channel < 245)))

        details["hue_std"] = round(h_std, 2)
        details["saturation_mean"] = round(s_mean, 2)
        details["saturation_std"] = round(s_std, 2)
        details["brightness_mean"] = round(v_mean, 2)
        details["brightness_std"] = round(v_std, 2)
        details["non_white_ratio"] = round(non_white_ratio, 4)

        color_score = 0.10
        color_score += min(s_mean / 80.0, 1.0) * 0.24
        color_score += min(s_std / 48.0, 1.0) * 0.18
        color_score += min(h_std / 30.0, 1.0) * 0.18
        color_score += min(v_std / 62.0, 1.0) * 0.18
        color_score += min(non_white_ratio / 0.45, 1.0) * 0.12

        if not bill_detected:
            color_score *= 0.75
            details["reject_reason"] = "Billet peu exploitable pour l'analyse couleur"
        elif non_white_ratio < 0.10 or s_mean < 14:
            color_score *= 0.55
            details["reject_reason"] = "Couleurs trop pauvres ou trop blanches pour un billet"

        color_score = min(max(color_score, 0.0), 1.0)
        details["color_score"] = round(color_score, 4)
        return color_score, details

    def assess_capture_quality(
        self,
        img_gray: np.ndarray,
        roi_bounds: Optional[Tuple[int, int, int, int]],
        bill_detected: bool,
        roi_source: str,
    ) -> Dict[str, object]:
        roi = self._crop_roi(img_gray, roi_bounds)
        focus_score = float(cv2.Laplacian(roi, cv2.CV_64F).var())
        brightness_mean = float(np.mean(roi))
        contrast_score = float(np.std(roi))
        half_h = roi.shape[0] // 2
        top_texture = float(np.std(roi[:half_h, :])) if half_h > 0 else contrast_score
        bottom_texture = float(np.std(roi[half_h:, :])) if half_h > 0 else contrast_score
        orientation_delta = bottom_texture - top_texture
        orientation_confidence = min(abs(orientation_delta) / 18.0, 1.0)
        orientation_status = "uncertain"
        if orientation_confidence >= 0.35:
            orientation_status = "upside_down_suspected" if orientation_delta > 0 else "upright_likely"

        total_area = img_gray.shape[0] * img_gray.shape[1]
        coverage_ratio = 0.0
        if roi_bounds:
            coverage_ratio = float((roi_bounds[2] * roi_bounds[3]) / total_area)

        quality_score = 0.0
        quality_score += min(focus_score / 180.0, 1.0) * 0.34
        quality_score += min(contrast_score / 55.0, 1.0) * 0.24
        quality_score += max(0.0, 1.0 - abs(brightness_mean - 145.0) / 145.0) * 0.22
        quality_score += min(coverage_ratio / 0.36, 1.0) * 0.20
        quality_score = round(min(max(quality_score, 0.0), 1.0), 4)

        tips: List[str] = []
        if coverage_ratio and coverage_ratio < 0.18:
            tips.append("Approche le telephone : le billet doit remplir environ 70% du cadre.")
        if coverage_ratio > 0.78:
            tips.append("Recule legerement pour voir les 4 coins du billet.")
        if focus_score < 110:
            tips.append("Stabilise le telephone et attends une image nette avant la capture.")
        if brightness_mean < 95:
            tips.append("Ajoute une lumiere douce et uniforme, sans ombre sur le billet.")
        if brightness_mean > 205:
            tips.append("Evite le flash direct et les reflets tres forts.")
        if contrast_score < 28:
            tips.append("Pose le billet sur un fond sombre et uni pour mieux separer les contours.")
        if not bill_detected:
            tips.append("Place le billet bien a plat et ne cache pas les coins avec les doigts.")
        if roi_source == "fallback-center":
            tips.append("Cadre le billet au centre avec un peu plus d'espace autour.")
        if orientation_status == "upside_down_suspected":
            tips.append("Le billet semble a l'envers. Tourne-le a 180 degres puis rescane.")
        if not tips:
            tips.append("Bonne capture : billet net, centre et bien eclaire.")

        return {
            "quality_score": quality_score,
            "focus_score": round(focus_score, 2),
            "brightness_mean": round(brightness_mean, 2),
            "contrast_score": round(contrast_score, 2),
            "coverage_ratio": round(coverage_ratio, 4),
            "roi_source": roi_source,
            "top_texture": round(top_texture, 2),
            "bottom_texture": round(bottom_texture, 2),
            "orientation_status": orientation_status,
            "orientation_confidence": round(orientation_confidence, 4),
            "tips": tips,
        }

    def compute_final_score(
        self,
        opencv_score: float,
        cnn_score: float,
        color_score: float,
        bill_detected: bool,
        capture_feedback: Dict[str, object],
    ) -> Tuple[float, bool, Optional[str]]:
        quality_score = float(capture_feedback.get("quality_score", 0.0))
        orientation_status = str(capture_feedback.get("orientation_status", "uncertain"))
        orientation_confidence = float(capture_feedback.get("orientation_confidence", 0.0))
        effective_threshold = self.CONFIDENCE_THRESHOLD
        if quality_score >= 0.72:
            effective_threshold -= 0.04
        elif quality_score < 0.42:
            effective_threshold += 0.03

        final_score = (
            opencv_score * self.OPENCV_WEIGHT
            + cnn_score * self.CNN_WEIGHT
            + color_score * self.COLOR_WEIGHT
            + max(quality_score - 0.55, -0.20) * 0.08
        )
        final_score = round(min(max(final_score, 0.0), 1.0), 6)

        reasons = []
        if not bill_detected:
            reasons.append("Billet non detecte clairement dans l'image")
        if opencv_score < 0.42:
            reasons.append(f"Geometrie insuffisante (OpenCV: {opencv_score:.3f})")
        if cnn_score < 0.36:
            reasons.append(f"Texture ou filigrane douteux (CNN: {cnn_score:.3f})")
        if color_score < 0.28:
            reasons.append(f"Couleurs insuffisantes (Couleur: {color_score:.3f})")
        if quality_score < 0.45:
            reasons.append("Qualite photo insuffisante")
        if orientation_status == "upside_down_suspected" and orientation_confidence >= 0.35:
            reasons.append("Orientation du billet invalide : tourne le billet puis rescane")

        is_authentic = (
            bill_detected
            and final_score >= effective_threshold
            and opencv_score >= 0.36
            and cnn_score >= 0.34
            and color_score >= 0.24
            and not (orientation_status == "upside_down_suspected" and orientation_confidence >= 0.35)
        )

        if is_authentic:
            return final_score, True, None

        if not reasons:
            reasons.append(f"Score global insuffisant ({final_score:.4f} < {effective_threshold:.2f})")

        return final_score, False, " | ".join(reasons)


ai_service = AIService()
