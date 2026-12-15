"""
TwinSense ML Inference & Explainability Service.
Loads trained Joblib artifacts, validates equipment-type compatibility,
runs Isolation Forest anomaly detection, calibrated Random Forest failure classification,
bearing vibration diagnostics, trajectory degradation horizon prediction, and SHAP explanations.
"""

from pathlib import Path
from typing import Any, Dict, List, Optional, TYPE_CHECKING
import gc
import json
import joblib
import numpy as np

if TYPE_CHECKING:
    import shap

ROOT_DIR = Path(__file__).resolve().parents[1]
ARTIFACTS_DIR = ROOT_DIR / "artifacts"


class IntelligenceModelManager:
    def __init__(self) -> None:
        self.registry: Dict[str, Any] = {"models": []}
        self.artifacts: Dict[str, Any] = {}
        self.shap_explainers: Dict[str, Any] = {}
        self.reload()

    def reload(self) -> None:
        reg_path = ARTIFACTS_DIR / "model_registry.json"
        if not reg_path.exists():
            self.registry = {"models": []}
            self.artifacts = {}
            self.shap_explainers = {}
            return

        # Load only lightweight registry metadata at boot; lazy-load .joblib & SHAP on first inference
        self.registry = json.loads(reg_path.read_text())
        self.artifacts = {}
        self.shap_explainers = {}

    def _get_artifact(self, model_name: str) -> Optional[Dict[str, Any]]:
        if model_name in self.artifacts:
            return self.artifacts[model_name]
        meta = self._find_meta(model_name)
        if not meta:
            return None
        artifact_file = ARTIFACTS_DIR / meta["artifactPath"]
        if not artifact_file.exists():
            return None
        loaded = joblib.load(artifact_file)
        self.artifacts[model_name] = loaded
        gc.collect()
        return loaded

    def _get_explainer(self, model_name: str) -> Optional[Any]:
        if model_name in self.shap_explainers:
            return self.shap_explainers[model_name]
        art = self._get_artifact(model_name)
        if not art or "base_rf" not in art:
            return None
        import shap
        explainer = shap.TreeExplainer(art["base_rf"])
        self.shap_explainers[model_name] = explainer
        return explainer

    def get_registry(self) -> Dict[str, Any]:
        return self.registry

    def _find_meta(self, model_name: str) -> Optional[Dict[str, Any]]:
        for entry in self.registry.get("models", []):
            if entry["modelName"] == model_name:
                return entry
        return None

    def _is_supported(self, model_name: str, equipment_type: str) -> bool:
        meta = self._find_meta(model_name)
        if not meta:
            return False
        return equipment_type in meta.get("supportedEquipmentTypes", [])

    def detect_anomaly(self, equipment_type: str, telemetry: Dict[str, Any]) -> Dict[str, Any]:
        model_name = "isolation_forest_mfg"
        art = self._get_artifact(model_name) if self._is_supported(model_name, equipment_type) else None
        if art is None:
            return {
                "status": "UNAVAILABLE",
                "sourceType": "UNAVAILABLE",
                "modelName": model_name,
                "modelVersion": "N/A",
                "reason": f"No validated anomaly detection model exists for equipment type '{equipment_type}'.",
            }
        meta = self._find_meta(model_name) or {}

        temp_c = float(telemetry.get("temperature") or telemetry.get("motorTemperature") or 45.0)
        vib = float(telemetry.get("vibration") or 1.5)
        rpm = float(telemetry.get("rpm") or 1540.0)
        torque = float(telemetry.get("torque") or 40.0)
        wear = float(telemetry.get("toolWear") or telemetry.get("tool_wear") or 40.0)
        current = float(telemetry.get("motorCurrent") or telemetry.get("motor_current") or 12.0)

        vec = np.array([[temp_c, vib, rpm, torque, wear, current]], dtype=float)
        scaled = art["scaler"].transform(vec)
        raw_pred = int(art["model"].predict(scaled)[0])  # -1 anomaly, 1 normal
        decision = float(art["model"].decision_function(scaled)[0])

        # Normalized anomaly score [0, 1] where higher means more anomalous
        anomaly_score = float(np.clip(0.5 - decision * 1.8, 0.0, 1.0))

        # Statistical feature deviation (z-score relative to healthy training baseline)
        means = np.array(art["baseline_mean"])
        stds = np.maximum(np.array(art["baseline_std"]), 1e-6)
        z_scores = (vec[0] - means) / stds

        feature_names = art["feature_cols"]
        deviations = []
        for idx, fname in enumerate(feature_names):
            deviations.append(
                {
                    "feature": fname,
                    "value": round(float(vec[0][idx]), 3),
                    "baselineMean": round(float(means[idx]), 3),
                    "zScore": round(float(z_scores[idx]), 3),
                    "absImpact": round(abs(float(z_scores[idx])), 3),
                }
            )
        deviations.sort(key=lambda d: d["absImpact"], reverse=True)

        return {
            "status": "AVAILABLE",
            "sourceType": "MODEL_DERIVED",
            "modelName": model_name,
            "modelVersion": meta.get("version", "1.0.0"),
            "isAnomaly": raw_pred == -1,
            "anomalyScore": round(anomaly_score, 4),
            "decisionFunction": round(decision, 4),
            "featureDeviations": deviations,
            "explainabilityMethod": "statistical_z_score_deviation",
        }

    def classify_failure(self, equipment_type: str, telemetry: Dict[str, Any]) -> Dict[str, Any]:
        model_name = "random_forest_ai4i"
        art = self._get_artifact(model_name) if self._is_supported(model_name, equipment_type) else None
        if art is None:
            return {
                "status": "UNAVAILABLE",
                "sourceType": "UNAVAILABLE",
                "modelName": model_name,
                "modelVersion": "N/A",
                "reason": f"No validated failure classification model exists for equipment type '{equipment_type}'.",
            }
        meta = self._find_meta(model_name) or {}

        temp_c = float(telemetry.get("temperature") or telemetry.get("motorTemperature") or 45.0)
        air_temp_k = float(telemetry.get("airTempK") or (299.5 + max(0.0, (temp_c - 45.0) * 0.15)))
        # Map manufacturing casing temp delta onto AI4I process_temp_k scale
        process_temp_k = float(telemetry.get("processTempK") or (air_temp_k + max(5.0, 10.5 - max(0.0, (temp_c - 65.0) * 0.25))))
        rpm = float(telemetry.get("rpm") or 1540.0)
        torque = float(telemetry.get("torque") or 40.0)
        wear = float(telemetry.get("toolWear") or telemetry.get("tool_wear") or 40.0)
        power_w = float(torque * (rpm * 2.0 * np.pi / 60.0))

        vec = np.array([[air_temp_k, process_temp_k, rpm, torque, wear, power_w]], dtype=float)
        probs = art["calibrated_model"].predict_proba(vec)[0]
        classes = list(art["calibrated_model"].classes_)
        prob_map = {str(cls): round(float(p), 4) for cls, p in zip(classes, probs)}

        no_fail_prob = prob_map.get("No Failure", 0.0)
        failure_prob = round(float(np.clip(1.0 - no_fail_prob, 0.0, 1.0)), 4)

        # Pick highest non-healthy fault if failure_prob is elevated, else predicted class
        non_normal = {k: v for k, v in prob_map.items() if k != "No Failure"}
        top_fault = max(non_normal.items(), key=lambda kv: kv[1])[0] if non_normal else "No Failure"
        predicted_class = str(classes[int(np.argmax(probs))])

        # Compute SHAP contributions on base Random Forest
        shap_contributions = self._compute_shap_contributions(
            model_name, vec, art["feature_cols"], classes, top_fault if failure_prob > 0.2 else predicted_class
        )

        # Bearing vibration sub-model if supported (e.g. Robotic Assembly Cell)
        bearing_result = None
        if self._is_supported("bearing_vibration_rf", equipment_type):
            bearing_result = self.classify_bearing_fault(equipment_type, telemetry)

        return {
            "status": "AVAILABLE",
            "sourceType": "MODEL_DERIVED",
            "modelName": model_name,
            "modelVersion": meta.get("version", "1.0.0"),
            "predictedClass": predicted_class,
            "topFaultCandidate": top_fault,
            "failureProbability": failure_prob,
            "classProbabilities": prob_map,
            "uncertaintyNote": "Calibrated sigmoid Random Forest probabilities on AI4I-2020 schema; no deterministic RUL timestamp claimed.",
            "shapContributions": shap_contributions,
            "bearingDiagnostics": bearing_result,
            "explainabilityMethod": "shap_tree_explainer",
        }

    def classify_bearing_fault(self, equipment_type: str, telemetry: Dict[str, Any]) -> Dict[str, Any]:
        model_name = "bearing_vibration_rf"
        art = self._get_artifact(model_name) if self._is_supported(model_name, equipment_type) else None
        if art is None:
            return {
                "status": "UNAVAILABLE",
                "sourceType": "UNAVAILABLE",
                "reason": f"Bearing vibration classifier is not validated for equipment type '{equipment_type}'.",
            }
        meta = self._find_meta(model_name) or {}

        vib_rms = float(telemetry.get("vibration") or 1.5)
        crest = float(telemetry.get("crestFactor") or (2.9 + max(0.0, (vib_rms - 2.0) * 0.65)))
        kurtosis = float(telemetry.get("kurtosis") or (3.0 + max(0.0, (vib_rms - 2.0) * 1.1)))
        vib_peak = float(telemetry.get("vibrationPeak") or (vib_rms * crest))
        temp = float(telemetry.get("temperature") or telemetry.get("motorTemperature") or 46.0)
        rpm = float(telemetry.get("rpm") or 1520.0)

        vec = np.array([[vib_rms, vib_peak, crest, kurtosis, temp, rpm]], dtype=float)
        probs = art["calibrated_model"].predict_proba(vec)[0]
        classes = list(art["calibrated_model"].classes_)
        prob_map = {str(cls): round(float(p), 4) for cls, p in zip(classes, probs)}
        predicted_class = str(classes[int(np.argmax(probs))])

        shap_contributions = self._compute_shap_contributions(
            model_name, vec, art["feature_cols"], classes, predicted_class
        )

        return {
            "status": "AVAILABLE",
            "sourceType": "MODEL_DERIVED",
            "modelName": model_name,
            "modelVersion": meta.get("version", "1.0.0"),
            "predictedBearingClass": predicted_class,
            "classProbabilities": prob_map,
            "shapContributions": shap_contributions,
        }

    def predict_degradation_horizon(
        self, equipment_type: str, history: List[Dict[str, Any]]
    ) -> Dict[str, Any]:
        model_name = "trajectory_horizon_rf"
        art = self._get_artifact(model_name) if self._is_supported(model_name, equipment_type) else None
        if art is None:
            return {
                "status": "UNAVAILABLE",
                "sourceType": "UNAVAILABLE",
                "modelName": model_name,
                "modelVersion": "N/A",
                "reason": f"No validated degradation horizon model exists for equipment type '{equipment_type}'.",
            }

        if not history:
            return {
                "status": "UNAVAILABLE",
                "sourceType": "UNAVAILABLE",
                "modelName": model_name,
                "modelVersion": "1.0.0",
                "reason": "Insufficient telemetry history window for horizon prediction.",
            }
        meta = self._find_meta(model_name) or {}

        recent = history[-5:]
        temps = [float(r.get("temperature") or r.get("motorTemperature") or 45.0) for r in recent]
        vibs = [float(r.get("vibration") or 1.5) for r in recent]
        torques = [float(r.get("torque") or 40.0) for r in recent]
        latest = recent[-1]

        temp_slope = (temps[-1] - temps[0]) / max(1, len(temps) - 1) if len(temps) > 1 else 0.0
        vib_slope = (vibs[-1] - vibs[0]) / max(1, len(vibs) - 1) if len(vibs) > 1 else 0.0

        vec = np.array(
            [[
                temps[-1],
                vibs[-1],
                torques[-1],
                float(latest.get("rpm") or 1540.0),
                float(latest.get("toolWear") or latest.get("tool_wear") or 40.0),
                float(latest.get("motorCurrent") or latest.get("motor_current") or 12.5),
                float(np.mean(temps)),
                float(np.mean(vibs)),
                float(np.mean(torques)),
                float(temp_slope),
                float(vib_slope),
            ]],
            dtype=float,
        )

        probs = art["calibrated_model"].predict_proba(vec)[0]
        imminent_prob = round(float(probs[1]), 4) if len(probs) > 1 else round(float(probs[0]), 4)

        shap_contributions = self._compute_shap_contributions(
            model_name, vec, art["feature_cols"], [0, 1], 1
        )

        # Express horizon carefully as probability within 10-tick window (NO false precision RUL)
        return {
            "status": "AVAILABLE",
            "sourceType": "MODEL_DERIVED",
            "modelName": model_name,
            "modelVersion": meta.get("version", "1.0.0"),
            "horizonWindowTicks": 10,
            "imminentDegradationProbability": imminent_prob,
            "uncertaintyBand": [
                round(max(0.0, imminent_prob - 0.08), 4),
                round(min(1.0, imminent_prob + 0.08), 4),
            ],
            "horizonSummary": (
                f"Calibrated {round(imminent_prob * 100, 1)}% (±8%) probability of threshold breach within next 10 simulation ticks."
            ),
            "shapContributions": shap_contributions,
        }

    def _compute_shap_contributions(
        self,
        model_name: str,
        vec: np.ndarray,
        feature_cols: List[str],
        classes: List[Any],
        target_class: Any,
    ) -> List[Dict[str, Any]]:
        explainer = self._get_explainer(model_name)
        if explainer is None:
            return []

        shap_vals = explainer.shap_values(vec)
        class_idx = classes.index(target_class) if target_class in classes else 0

        if isinstance(shap_vals, list):
            vals = np.asarray(shap_vals[class_idx])[0]
        else:
            arr = np.asarray(shap_vals)
            if arr.ndim == 3:
                vals = arr[0, :, class_idx]
            elif arr.ndim == 2:
                vals = arr[0]
            else:
                vals = arr.ravel()

        contributions = []
        for idx, fname in enumerate(feature_cols):
            sv = float(vals[idx])
            contributions.append(
                {
                    "feature": fname,
                    "value": round(float(vec[0][idx]), 3),
                    "shapValue": round(sv, 4),
                    "direction": "increases_risk" if sv >= 0 else "decreases_risk",
                    "absImpact": round(abs(sv), 4),
                }
            )
        contributions.sort(key=lambda c: c["absImpact"], reverse=True)
        return contributions


model_manager = IntelligenceModelManager()
