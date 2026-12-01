"""
Benchmark script for college viva / project report:
Evaluates MTCNN + FaceNet512 (InceptionResnetV1) cosine similarity separation
and inference latency across stored case & sighting portraits in database.db.

Usage:
    .\.venv\Scripts\python.exe benchmark_models.py
"""
import os
import time
from sqlmodel import Session, select

from app.ai_engine import cosine_similarity, detect_from_bytes, similarity_to_confidence
from app.database import engine
from app.models import MissingCase
from app.routers.cases_router import UPLOADS_DIR


def main():
    with Session(engine) as session:
        cases = session.exec(select(MissingCase)).all()

    if len(cases) < 2:
        print("Need at least 2 cases in database.db to benchmark. Run seed_real_cases.py first.")
        return

    latencies = []
    embeddings = []
    for c in cases:
        path = os.path.join(UPLOADS_DIR, os.path.basename(c.photo_path))
        if not os.path.exists(path):
            continue
        with open(path, "rb") as f:
            raw = f.read()
        t0 = time.perf_counter()
        faces = detect_from_bytes(raw)
        elapsed_ms = (time.perf_counter() - t0) * 1000
        if faces:
            latencies.append(elapsed_ms)
            embeddings.append((c.person_name, faces[0]["embedding"]))

    print("=== SafeReturn FaceNet512 Benchmark ===")
    print(f"Samples evaluated : {len(embeddings)}")
    if latencies:
        print(f"Avg inference time: {sum(latencies)/len(latencies):.1f} ms")

    print("\nPairwise Cosine Similarity Matrix (Different-Person Separation):")
    for i in range(len(embeddings)):
        for j in range(i + 1, len(embeddings)):
            n1, e1 = embeddings[i]
            n2, e2 = embeddings[j]
            sim = cosine_similarity(e1, e2)
            conf = similarity_to_confidence(sim)
            print(f"  {n1} vs {n2}: cosine={sim:.4f}, confidence={conf:.1f}%")


if __name__ == "__main__":
    main()
