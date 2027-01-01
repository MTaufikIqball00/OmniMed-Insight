"""
Builds the reference used to flag images unlike the checkpoint's training data.

A classifier can be ~100% confident on random noise, so confidence alone cannot be
trusted on uploads. This stores DenseNet features of in-distribution synthetic images
and a cosine-distance threshold from separate held-out patients.

Run from ai-service-python/:  python -m imaging_pipeline.fit_ood_reference
"""

import os
from pathlib import Path

import numpy as np
import torch

from app.xai_engine import OOD_REFERENCE_FILENAME, MedicalDenseNetXaiEngine, ood_distance
from imaging_pipeline.dataset import _render_synthetic_cxr_view

MODELS_DIR = Path(__file__).resolve().parents[1] / "models" / "imaging"
SEED = 42
REFERENCE_PATIENTS = range(0, 20)
HELD_OUT_PATIENTS = range(1000, 1015)
THRESHOLD_MARGIN = 1.5


def extract(engine: MedicalDenseNetXaiEngine, patients: range) -> np.ndarray:
    rows = []
    for pid in patients:
        for label in range(4):
            arr = _render_synthetic_cxr_view(patient_idx=pid, view_idx=0, label=label, seed=SEED)
            tensor, _ = engine._prepare_tensor(arr / 255.0)
            with torch.no_grad():
                activation = engine.model.features[:-1](tensor)
            rows.append(engine.pooled_features(activation))
    return np.stack(rows)


def main() -> None:
    os.environ["MODEL_WEIGHTS_PATH"] = str(MODELS_DIR / "densenet121_cxr_calibrated.pt")
    engine = MedicalDenseNetXaiEngine()
    if engine.checkpoint_sha256 is None:
        raise SystemExit(f"Checkpoint not loaded: {engine.checkpoint_load_error}")

    reference = extract(engine, REFERENCE_PATIENTS).astype(np.float16)
    held_out = [ood_distance(f, reference) for f in extract(engine, HELD_OUT_PATIENTS)]
    threshold = max(held_out) * THRESHOLD_MARGIN
    np.savez_compressed(
        MODELS_DIR / OOD_REFERENCE_FILENAME,
        features=reference,
        threshold=np.float32(threshold),
        checkpoint_sha256=engine.checkpoint_sha256,
    )
    print(f"reference={len(reference)} held_out_max={max(held_out):.4f} threshold={threshold:.4f}")


if __name__ == "__main__":
    main()
