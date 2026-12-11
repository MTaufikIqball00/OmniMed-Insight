import sys
from pathlib import Path

import numpy as np
import pytest

AI_SERVICE_ROOT = Path(__file__).resolve().parents[1]
if str(AI_SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(AI_SERVICE_ROOT))

from app.calibration import MulticlassPlattScaler, TemperatureScaler, compute_ece


def test_compute_ece_rejects_non_positive_bins_and_handles_empty():
    with pytest.raises(ValueError, match="n_bins"):
        compute_ece([0, 1], [0.2, 0.8], n_bins=0)

    ece_empty, bins_empty = compute_ece([], [], n_bins=10)
    assert ece_empty == 0.0
    assert bins_empty == []


def test_compute_ece_perfect_calibration_is_zero():
    y_true = np.array([0, 0, 1, 1])
    y_prob = np.array([0.0, 0.0, 1.0, 1.0])
    ece, bins = compute_ece(y_true, y_prob, n_bins=10)
    assert ece == 0.0
    assert len(bins) == 2


def test_temperature_scaler_bounds_and_roundtrip():
    low = TemperatureScaler(temperature=0.001)
    high = TemperatureScaler(temperature=999.0)
    assert low.temperature == 0.05
    assert high.temperature == 20.0

    scaler = TemperatureScaler(temperature=1.5)
    probs_1d = scaler.predict_proba([2.0, 0.5, -1.0])
    assert probs_1d.shape == (3,)
    assert pytest.approx(float(np.sum(probs_1d)), abs=1e-6) == 1.0

    reloaded = TemperatureScaler.from_dict(scaler.to_dict())
    assert reloaded.temperature == pytest.approx(1.5)


def test_multiclass_platt_scaler_fits_and_preserves_probability_simplex():
    rng = np.random.default_rng(7)
    logits = rng.normal(0.0, 2.0, size=(30, 4))
    labels = np.argmax(logits, axis=1)
    platt = MulticlassPlattScaler().fit(logits, labels)
    probs = platt.predict_proba(logits)
    assert probs.shape == (30, 4)
    assert np.all(probs >= 0.0) and np.all(probs <= 1.0)
    assert np.allclose(np.sum(probs, axis=1), 1.0, atol=1e-6)
