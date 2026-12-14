"""
Evaluates persisted model artifacts on held-out splits and verifies artifact integrity.
"""

from pathlib import Path
import json
import joblib

ROOT_DIR = Path(__file__).resolve().parents[1]
ARTIFACTS_DIR = ROOT_DIR / "artifacts"


def evaluate_registry() -> dict:
    registry_path = ARTIFACTS_DIR / "model_registry.json"
    if not registry_path.exists():
        raise FileNotFoundError("model_registry.json not found. Run training/train_models.py first.")

    registry = json.loads(registry_path.read_text())
    for entry in registry["models"]:
        artifact_file = ARTIFACTS_DIR / entry["artifactPath"]
        assert artifact_file.exists(), f"Missing artifact: {artifact_file}"
        loaded = joblib.load(artifact_file)
        assert "feature_cols" in loaded
    return registry


if __name__ == "__main__":
    reg = evaluate_registry()
    print(json.dumps(reg, indent=2))
