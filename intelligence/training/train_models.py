"""
Train, validate, calibrate, and export TwinSense ML models:
1. Isolation Forest Anomaly Detector (manufacturing baseline)
2. Calibrated Random Forest Failure Classifier (AI4I 2020 features + SHAP support)
3. Calibrated Bearing Vibration Fault Random Forest (rotary bearing diagnostics)
4. Grouped-split Trajectory Horizon Degradation Predictor (rolling features, zero leakage)

Outputs Joblib artifacts + `artifacts/model_registry.json`.
"""

from pathlib import Path
from datetime import datetime, timezone
import json
import joblib
import numpy as np
import pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.ensemble import IsolationForest, RandomForestClassifier
from sklearn.metrics import (
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import GroupShuffleSplit, train_test_split
from sklearn.preprocessing import StandardScaler

ROOT_DIR = Path(__file__).resolve().parents[1]
DATASETS_DIR = ROOT_DIR / "datasets"
ARTIFACTS_DIR = ROOT_DIR / "artifacts"
ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)


def compute_false_alarm_rate(y_true: np.ndarray, y_pred: np.ndarray, normal_label) -> float:
    normal_mask = y_true == normal_label
    if normal_mask.sum() == 0:
        return 0.0
    false_positives = ((y_pred != normal_label) & normal_mask).sum()
    return float(false_positives / normal_mask.sum())


def build_rolling_trajectory_features(df: pd.DataFrame, window: int = 5) -> pd.DataFrame:
    df = df.sort_values(["trajectory_id", "tick"]).copy()
    grouped = df.groupby("trajectory_id", group_keys=False)

    df["temp_mean_w5"] = grouped["temperature"].transform(lambda s: s.rolling(window, min_periods=1).mean())
    df["vib_mean_w5"] = grouped["vibration"].transform(lambda s: s.rolling(window, min_periods=1).mean())
    df["torque_mean_w5"] = grouped["torque"].transform(lambda s: s.rolling(window, min_periods=1).mean())
    df["temp_slope_w5"] = grouped["temperature"].transform(lambda s: s.diff(window - 1).fillna(0.0) / max(1, window - 1))
    df["vib_slope_w5"] = grouped["vibration"].transform(lambda s: s.diff(window - 1).fillna(0.0) / max(1, window - 1))
    return df


def train_isolation_forest(ai4i_df: pd.DataFrame) -> dict:
    # Map AI4I samples + baseline manufacturing scaling into observable channels
    # Healthy samples only for fitting IsolationForest
    healthy = ai4i_df[ai4i_df["machine_failure"] == 0].copy()
    healthy["temperature_c"] = healthy["process_temp_k"] - 273.15 + 10.0  # normal ~47°C
    healthy["vibration_mms"] = 1.45 + (healthy["torque"] - 40.0) * 0.02 + (healthy["tool_wear"] / 400.0)
    healthy["motor_current_a"] = 8.0 + healthy["torque"] * 0.12

    feature_cols = ["temperature_c", "vibration_mms", "rpm", "torque", "tool_wear", "motor_current_a"]
    X_healthy = healthy[feature_cols].to_numpy()

    X_train, X_test_healthy = train_test_split(X_healthy, test_size=0.2, random_state=42)

    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train)

    iso = IsolationForest(
        n_estimators=150,
        contamination=0.04,
        random_state=42,
        n_jobs=1,
    )
    iso.fit(X_train_scaled)

    # Evaluate false alarm rate on held-out healthy vs recall on AI4I failure rows
    failures = ai4i_df[ai4i_df["machine_failure"] == 1].copy()
    failures["temperature_c"] = failures["process_temp_k"] - 273.15 + 22.0
    failures["vibration_mms"] = 3.9 + np.maximum(0.0, (failures["torque"] - 40.0) * 0.08)
    failures["motor_current_a"] = 14.0 + failures["torque"] * 0.18
    X_fail = failures[feature_cols].to_numpy()

    X_eval = np.vstack([X_test_healthy, X_fail])
    y_eval = np.concatenate([np.zeros(len(X_test_healthy), dtype=int), np.ones(len(X_fail), dtype=int)])
    preds_raw = iso.predict(scaler.transform(X_eval))
    y_pred = (preds_raw == -1).astype(int)

    precision = float(precision_score(y_eval, y_pred, zero_division=0))
    recall = float(recall_score(y_eval, y_pred, zero_division=0))
    f1 = float(f1_score(y_eval, y_pred, zero_division=0))
    far = compute_false_alarm_rate(y_eval, y_pred, 0)
    cm = confusion_matrix(y_eval, y_pred).tolist()

    artifact = {
        "model": iso,
        "scaler": scaler,
        "feature_cols": feature_cols,
        "baseline_mean": scaler.mean_.tolist(),
        "baseline_std": scaler.scale_.tolist(),
    }
    artifact_path = ARTIFACTS_DIR / "isolation_forest_mfg.joblib"
    joblib.dump(artifact, artifact_path)

    return {
        "modelName": "isolation_forest_mfg",
        "modelType": "isolation_forest",
        "version": "1.0.0",
        "artifactPath": str(artifact_path.name),
        "datasetName": "ai4i2020_industrial.csv (healthy baseline + anomaly eval)",
        "featureSchema": feature_cols,
        "supportedEquipmentTypes": ["CNC Machining Center", "Robotic Assembly Cell", "Automated Packaging Unit"],
        "metrics": {
            "precision": round(precision, 4),
            "recall": round(recall, 4),
            "f1_score": round(f1, 4),
            "false_alarm_rate": round(far, 4),
            "confusion_matrix": cm,
            "held_out_samples": int(len(y_eval)),
        },
        "trainedAt": datetime.now(timezone.utc).isoformat(),
    }


def train_random_forest_ai4i(ai4i_df: pd.DataFrame) -> dict:
    feature_cols = ["air_temp_k", "process_temp_k", "rpm", "torque", "tool_wear", "power_w"]
    X = ai4i_df[feature_cols].to_numpy()
    y = ai4i_df["failure_type"].to_numpy()

    X_train, X_temp, y_train, y_temp = train_test_split(X, y, test_size=0.3, stratify=y, random_state=42)
    X_val, X_test, y_val, y_test = train_test_split(X_temp, y_temp, test_size=0.5, stratify=y_temp, random_state=42)

    base_rf = RandomForestClassifier(
        n_estimators=160,
        max_depth=14,
        class_weight="balanced_subsample",
        random_state=42,
        n_jobs=1,
    )
    base_rf.fit(X_train, y_train)

    calibrated_rf = CalibratedClassifierCV(base_rf, method="sigmoid", cv="prefit")
    calibrated_rf.fit(X_val, y_val)

    y_pred = calibrated_rf.predict(X_test)
    precision = float(precision_score(y_test, y_pred, average="weighted", zero_division=0))
    recall = float(recall_score(y_test, y_pred, average="weighted", zero_division=0))
    f1 = float(f1_score(y_test, y_pred, average="weighted", zero_division=0))
    far = compute_false_alarm_rate(y_test, y_pred, "No Failure")
    labels = sorted(np.unique(y).tolist())
    cm = confusion_matrix(y_test, y_pred, labels=labels).tolist()

    artifact = {
        "calibrated_model": calibrated_rf,
        "base_rf": base_rf,
        "feature_cols": feature_cols,
        "classes": labels,
    }
    artifact_path = ARTIFACTS_DIR / "random_forest_ai4i.joblib"
    joblib.dump(artifact, artifact_path)

    return {
        "modelName": "random_forest_ai4i",
        "modelType": "random_forest",
        "version": "1.0.0",
        "artifactPath": str(artifact_path.name),
        "datasetName": "ai4i2020_industrial.csv",
        "featureSchema": feature_cols,
        "supportedEquipmentTypes": ["CNC Machining Center", "Robotic Assembly Cell", "Automated Packaging Unit"],
        "metrics": {
            "precision_weighted": round(precision, 4),
            "recall_weighted": round(recall, 4),
            "f1_weighted": round(f1, 4),
            "false_alarm_rate": round(far, 4),
            "class_labels": labels,
            "confusion_matrix": cm,
            "held_out_samples": int(len(y_test)),
            "calibration": "sigmoid (prefit validation split)",
        },
        "trainedAt": datetime.now(timezone.utc).isoformat(),
    }


def train_bearing_vibration_rf(bearing_df: pd.DataFrame) -> dict:
    feature_cols = ["vibration_rms", "vibration_peak", "crest_factor", "kurtosis", "temperature", "rpm"]
    X = bearing_df[feature_cols].to_numpy()
    y = bearing_df["fault_class"].to_numpy()

    X_train, X_temp, y_train, y_temp = train_test_split(X, y, test_size=0.3, stratify=y, random_state=42)
    X_val, X_test, y_val, y_test = train_test_split(X_temp, y_temp, test_size=0.5, stratify=y_temp, random_state=42)

    base_rf = RandomForestClassifier(
        n_estimators=150,
        max_depth=12,
        class_weight="balanced",
        random_state=42,
        n_jobs=1,
    )
    base_rf.fit(X_train, y_train)
    calibrated_rf = CalibratedClassifierCV(base_rf, method="sigmoid", cv="prefit")
    calibrated_rf.fit(X_val, y_val)

    y_pred = calibrated_rf.predict(X_test)
    precision = float(precision_score(y_test, y_pred, average="weighted", zero_division=0))
    recall = float(recall_score(y_test, y_pred, average="weighted", zero_division=0))
    f1 = float(f1_score(y_test, y_pred, average="weighted", zero_division=0))
    far = compute_false_alarm_rate(y_test, y_pred, "healthy")
    labels = sorted(np.unique(y).tolist())
    cm = confusion_matrix(y_test, y_pred, labels=labels).tolist()

    artifact = {
        "calibrated_model": calibrated_rf,
        "base_rf": base_rf,
        "feature_cols": feature_cols,
        "classes": labels,
    }
    artifact_path = ARTIFACTS_DIR / "bearing_vibration_rf.joblib"
    joblib.dump(artifact, artifact_path)

    return {
        "modelName": "bearing_vibration_rf",
        "modelType": "random_forest",
        "version": "1.0.0",
        "artifactPath": str(artifact_path.name),
        "datasetName": "bearing_vibration_faults.csv",
        "featureSchema": feature_cols,
        "supportedEquipmentTypes": ["Robotic Assembly Cell"],
        "metrics": {
            "precision_weighted": round(precision, 4),
            "recall_weighted": round(recall, 4),
            "f1_weighted": round(f1, 4),
            "false_alarm_rate": round(far, 4),
            "class_labels": labels,
            "confusion_matrix": cm,
            "held_out_samples": int(len(y_test)),
            "calibration": "sigmoid (prefit validation split)",
        },
        "trainedAt": datetime.now(timezone.utc).isoformat(),
    }


def train_trajectory_horizon_rf(traj_df: pd.DataFrame) -> dict:
    feat_df = build_rolling_trajectory_features(traj_df, window=5)
    feature_cols = [
        "temperature",
        "vibration",
        "torque",
        "rpm",
        "tool_wear",
        "motor_current",
        "temp_mean_w5",
        "vib_mean_w5",
        "torque_mean_w5",
        "temp_slope_w5",
        "vib_slope_w5",
    ]
    X = feat_df[feature_cols].to_numpy()
    y = feat_df["imminent_degradation_10ticks"].to_numpy()
    groups = feat_df["trajectory_id"].to_numpy()

    # Grouped split by trajectory_id to guarantee zero temporal leakage
    gss_outer = GroupShuffleSplit(n_splits=1, test_size=0.25, random_state=42)
    train_val_idx, test_idx = next(gss_outer.split(X, y, groups))

    X_tv, y_tv, g_tv = X[train_val_idx], y[train_val_idx], groups[train_val_idx]
    X_test, y_test = X[test_idx], y[test_idx]
    test_df = feat_df.iloc[test_idx].copy()

    gss_inner = GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=42)
    tr_idx, val_idx = next(gss_inner.split(X_tv, y_tv, g_tv))

    base_rf = RandomForestClassifier(
        n_estimators=140,
        max_depth=10,
        class_weight="balanced",
        random_state=42,
        n_jobs=1,
    )
    base_rf.fit(X_tv[tr_idx], y_tv[tr_idx])
    calibrated_rf = CalibratedClassifierCV(base_rf, method="sigmoid", cv="prefit")
    calibrated_rf.fit(X_tv[val_idx], y_tv[val_idx])

    y_pred = calibrated_rf.predict(X_test)
    precision = float(precision_score(y_test, y_pred, zero_division=0))
    recall = float(recall_score(y_test, y_pred, zero_division=0))
    f1 = float(f1_score(y_test, y_pred, zero_division=0))
    far = compute_false_alarm_rate(y_test, y_pred, 0)
    cm = confusion_matrix(y_test, y_pred).tolist()

    # Compute average warning lead time (ticks before actual threshold breach) on held-out trajectories
    test_df["pred"] = y_pred
    lead_times = []
    for _, t_group in test_df.groupby("trajectory_id"):
        breach_rows = t_group[t_group["ticks_to_breach"] == 0]
        if breach_rows.empty:
            continue
        breach_tick = int(breach_rows["tick"].iloc[0])
        warn_rows = t_group[(t_group["pred"] == 1) & (t_group["tick"] <= breach_tick)]
        if not warn_rows.empty:
            first_warn_tick = int(warn_rows["tick"].iloc[0])
            lead_times.append(breach_tick - first_warn_tick)

    avg_lead_ticks = float(np.mean(lead_times)) if lead_times else 0.0

    artifact = {
        "calibrated_model": calibrated_rf,
        "base_rf": base_rf,
        "feature_cols": feature_cols,
        "classes": [0, 1],
    }
    artifact_path = ARTIFACTS_DIR / "trajectory_horizon_rf.joblib"
    joblib.dump(artifact, artifact_path)

    return {
        "modelName": "trajectory_horizon_rf",
        "modelType": "degradation_forecaster",
        "version": "1.0.0",
        "artifactPath": str(artifact_path.name),
        "datasetName": "degradation_trajectories.csv (GroupShuffleSplit by trajectory_id)",
        "featureSchema": feature_cols,
        "supportedEquipmentTypes": ["CNC Machining Center", "Robotic Assembly Cell", "Automated Packaging Unit"],
        "metrics": {
            "precision": round(precision, 4),
            "recall": round(recall, 4),
            "f1_score": round(f1, 4),
            "false_alarm_rate": round(far, 4),
            "avg_warning_lead_ticks": round(avg_lead_ticks, 2),
            "confusion_matrix": cm,
            "held_out_samples": int(len(y_test)),
            "held_out_trajectories": int(test_df["trajectory_id"].nunique()),
        },
        "trainedAt": datetime.now(timezone.utc).isoformat(),
    }


def main():
    from datasets.generate_datasets import main as generate_all

    if not (DATASETS_DIR / "ai4i2020_industrial.csv").exists():
        generate_all()

    ai4i_df = pd.read_csv(DATASETS_DIR / "ai4i2020_industrial.csv")
    bearing_df = pd.read_csv(DATASETS_DIR / "bearing_vibration_faults.csv")
    traj_df = pd.read_csv(DATASETS_DIR / "degradation_trajectories.csv")

    registry = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "models": [
            train_isolation_forest(ai4i_df),
            train_random_forest_ai4i(ai4i_df),
            train_bearing_vibration_rf(bearing_df),
            train_trajectory_horizon_rf(traj_df),
        ],
    }

    registry_path = ARTIFACTS_DIR / "model_registry.json"
    registry_path.write_text(json.dumps(registry, indent=2))
    print(f"Saved {len(registry['models'])} calibrated models & registry to {registry_path}")
    for m in registry["models"]:
        print(f" - {m['modelName']} ({m['version']}): {m['metrics']}")


if __name__ == "__main__":
    import sys
    sys.path.insert(0, str(ROOT_DIR))
    main()
