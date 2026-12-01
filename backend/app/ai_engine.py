import io
import json
import os
import threading
from typing import Dict, List, Optional, Tuple

import cv2
import numpy as np
import torch
from facenet_pytorch import InceptionResnetV1, MTCNN
from PIL import Image

_lock = threading.Lock()
_mtcnn: Optional[MTCNN] = None
_resnet: Optional[InceptionResnetV1] = None
_device = torch.device("cuda" if torch.cuda.is_available() else "cpu")


def _get_models() -> Tuple[MTCNN, InceptionResnetV1]:
    """Lazily initialize MTCNN face detector and InceptionResnetV1 (FaceNet512) embedder."""
    global _mtcnn, _resnet
    with _lock:
        if _mtcnn is None:
            _mtcnn = MTCNN(
                image_size=160,
                margin=20,
                min_face_size=30,
                thresholds=[0.6, 0.7, 0.7],
                keep_all=True,
                device=_device,
            )
        if _resnet is None:
            _resnet = InceptionResnetV1(pretrained="vggface2").eval().to(_device)
    return _mtcnn, _resnet


def _bytes_to_pil(image_bytes: bytes) -> Image.Image:
    return Image.open(io.BytesIO(image_bytes)).convert("RGB")


def _bgr_to_pil(frame_bgr: np.ndarray) -> Image.Image:
    rgb = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2RGB)
    return Image.fromarray(rgb)


def detect_faces_and_embeddings(pil_img: Image.Image) -> List[Dict]:
    """
    Detect all faces in a PIL RGB image and return:
    [{"bbox": [x1, y1, x2, y2], "det_prob": float, "embedding": [512 floats]}]
    """
    mtcnn, resnet = _get_models()
    boxes, probs = mtcnn.detect(pil_img)
    if boxes is None or len(boxes) == 0:
        return []

    aligned_faces = mtcnn(pil_img)
    if aligned_faces is None:
        return []

    if aligned_faces.ndim == 3:
        aligned_faces = aligned_faces.unsqueeze(0)

    with torch.no_grad():
        embeddings = resnet(aligned_faces.to(_device)).cpu().numpy()

    w, h = pil_img.size
    results = []
    for idx, (box, prob) in enumerate(zip(boxes, probs)):
        if idx >= len(embeddings):
            break
        if prob is not None and prob < 0.80:
            continue
        x1, y1, x2, y2 = [int(max(0, round(v))) for v in box]
        x2 = min(w, x2)
        y2 = min(h, y2)
        emb = embeddings[idx]
        norm = np.linalg.norm(emb)
        if norm > 0:
            emb = emb / norm
        results.append(
            {
                "bbox": [x1, y1, x2, y2],
                "det_prob": round(float(prob or 0.99), 4),
                "embedding": emb.astype(float).tolist(),
            }
        )
    return results


def detect_from_bytes(image_bytes: bytes) -> List[Dict]:
    pil_img = _bytes_to_pil(image_bytes)
    return detect_faces_and_embeddings(pil_img)


def cosine_similarity(emb1: List[float], emb2: List[float]) -> float:
    a = np.asarray(emb1, dtype=np.float32)
    b = np.asarray(emb2, dtype=np.float32)
    denom = float(np.linalg.norm(a) * np.linalg.norm(b))
    if denom < 1e-8:
        return 0.0
    return float(np.dot(a, b) / denom)


def similarity_to_confidence(similarity: float) -> float:
    """
    Map FaceNet cosine similarity to an intuitive 0-100% confidence score.
    Same-person FaceNet512 pairs typically score 0.55 - 0.90+.
    """
    clamped = max(0.0, min(1.0, (similarity - 0.25) / 0.60))
    return round(clamped * 100.0, 2)


def extract_unique_faces_from_video(
    video_path: str, sample_every_n_frames: int = 15, max_unique: int = 12
) -> List[Dict]:
    """
    Sample frames from a video, extract faces + embeddings, and deduplicate
    repeated appearances of the same person across frames.
    Returns list of {"embedding": [...], "crop_rgb": PIL.Image, "frame_idx": int}.
    """
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        return []

    unique_faces: List[Dict] = []
    frame_idx = 0

    try:
        while cap.isOpened() and len(unique_faces) < max_unique:
            ret, frame = cap.read()
            if not ret:
                break
            if frame_idx % sample_every_n_frames == 0:
                pil_img = _bgr_to_pil(frame)
                detected = detect_faces_and_embeddings(pil_img)
                for face in detected:
                    emb = face["embedding"]
                    is_dup = any(
                        cosine_similarity(emb, existing["embedding"]) > 0.82
                        for existing in unique_faces
                    )
                    if not is_dup:
                        x1, y1, x2, y2 = face["bbox"]
                        pad = 20
                        w, h = pil_img.size
                        crop = pil_img.crop(
                            (
                                max(0, x1 - pad),
                                max(0, y1 - pad),
                                min(w, x2 + pad),
                                min(h, y2 + pad),
                            )
                        )
                        unique_faces.append(
                            {
                                "embedding": emb,
                                "crop_pil": crop,
                                "frame_idx": frame_idx,
                                "bbox": face["bbox"],
                            }
                        )
                        if len(unique_faces) >= max_unique:
                            break
            frame_idx += 1
    finally:
        cap.release()

    return unique_faces


def parse_embedding(raw: str) -> List[float]:
    return json.loads(raw)
