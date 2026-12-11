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
