"""
Computes the ICU predictions shown when the app is first opened, with the real model.

Reads the sample patients' inputs from seed_inputs.json and writes one file for the
Rust backend and one for the browser demo. Re-run after every ICU model change:

    cd ai-service-python && python -m icu_pipeline.build_seed_predictions
"""

import json
from pathlib import Path
from typing import Any, Dict, List

from app.icu_engine import IcuEarlyWarningEngine

REPO_ROOT = Path(__file__).resolve().parents[2]
INPUTS_PATH = Path(__file__).with_name("seed_inputs.json")
OUTPUT_PATHS = {
    "backend": REPO_ROOT / "backend-rust" / "assets" / "icu_seed_predictions.json",
    "demo": REPO_ROOT / "frontend" / "src" / "lib" / "icuDemoPredictions.json",
}


def compute_predictions(engine: IcuEarlyWarningEngine, stays: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    return [
        engine.predict(
            stay_id=s["stay_id"],
            patient_id=s["patient_id"],
            current_iculos=s["hour"],
            observations=[
                {"iculos_hour": hour, "variable_name": name, "value": value}
                for hour, name, value in s["observations"]
            ],
            age=s["age"],
            gender=s["gender"],
        )
        for s in stays
    ]


def main() -> None:
    engine = IcuEarlyWarningEngine()
    inputs = json.loads(INPUTS_PATH.read_text(encoding="utf-8"))
    for target, path in OUTPUT_PATHS.items():
        predictions = compute_predictions(engine, inputs[target])
        path.write_text(json.dumps(predictions, indent=1, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
        for p in predictions:
            print(target, p["stay_id"], p["risk_score"], p["risk_tier"])


if __name__ == "__main__":
    main()
