"""
Reproducible dataset generation / ingestion for TwinSense ML pipelines:
1. AI4I 2020 Industrial Predictive Maintenance dataset schema (or loads external CSV if provided).
2. Bearing Vibration Fault dataset (time-domain RMS, kurtosis, crest factor, peak, temp, RPM).
3. Grouped Time-Series Degradation Trajectories (distinct trajectory_id groups to prevent temporal leakage).
"""

from pathlib import Path
import json
import numpy as np
import pandas as pd


DATASETS_DIR = Path(__file__).resolve().parent


def generate_ai4i_dataset(seed: int = 2026, n_samples: int = 10000) -> Path:
    """
    Generates an AI4I 2020-compatible dataset following Matzka (2020) physical failure rules
    (TWF, HDF, PWF, OSF) with realistic sensor noise. If an external `ai4i2020.csv` exists
    in `datasets/external/`, loads and normalizes it instead.
    """
    external_csv = DATASETS_DIR / "external" / "ai4i2020.csv"
    out_path = DATASETS_DIR / "ai4i2020_industrial.csv"
    if external_csv.exists():
        df = pd.read_csv(external_csv)
        df.to_csv(out_path, index=False)
        return out_path

    rng = np.random.default_rng(seed)
    types = rng.choice(["L", "M", "H"], size=n_samples, p=[0.6, 0.3, 0.1])
    air_temp = rng.normal(300.0, 2.0, size=n_samples)
    process_temp = air_temp + rng.normal(10.0, 1.0, size=n_samples)
    rpm = np.clip(rng.normal(1538.0, 179.0, size=n_samples), 900.0, 2886.0)
    torque = np.clip(rng.normal(40.0, 9.9, size=n_samples), 3.8, 76.6)

    base_wear = np.array([2.0 if t == "L" else (3.0 if t == "M" else 5.0) for t in types])
    tool_wear = np.clip(rng.uniform(0, 235, size=n_samples) + base_wear * rng.uniform(0, 3, size=n_samples), 0, 255)

    # Physical failure rules per AI4I 2020 specification
    omega = rpm * (2.0 * np.pi / 60.0)
    power_w = torque * omega

    twf = (tool_wear >= 200) & (rng.random(n_samples) < 0.72)
    hdf = ((process_temp - air_temp) < 8.6) & (rpm < 1380)
    pwf = (power_w < 3500.0) | (power_w > 9000.0)
    osf_limit = np.where(types == "L", 11000.0, np.where(types == "M", 12000.0, 13000.0))
    osf = (tool_wear * torque) > osf_limit

    failure_type = np.full(n_samples, "No Failure", dtype=object)
    failure_type[twf] = "TWF"
    failure_type[hdf] = "HDF"
    failure_type[pwf] = "PWF"
    failure_type[osf] = "OSF"
    machine_failure = (failure_type != "No Failure").astype(int)

    # Inject small sensor noise so decision boundaries are realistic rather than brittle rules
    air_temp_obs = np.round(air_temp + rng.normal(0, 0.25, size=n_samples), 2)
    process_temp_obs = np.round(process_temp + rng.normal(0, 0.25, size=n_samples), 2)
    rpm_obs = np.round(rpm + rng.normal(0, 8.0, size=n_samples), 1)
    torque_obs = np.round(torque + rng.normal(0, 0.6, size=n_samples), 2)
    wear_obs = np.round(tool_wear + rng.normal(0, 1.5, size=n_samples), 1)

    df = pd.DataFrame(
        {
            "type": types,
            "air_temp_k": air_temp_obs,
            "process_temp_k": process_temp_obs,
            "rpm": rpm_obs,
            "torque": torque_obs,
            "tool_wear": np.clip(wear_obs, 0, 260),
            "power_w": np.round(torque_obs * (rpm_obs * 2.0 * np.pi / 60.0), 2),
            "machine_failure": machine_failure,
            "failure_type": failure_type,
        }
    )
    df.to_csv(out_path, index=False)
    return out_path


def generate_bearing_vibration_dataset(seed: int = 2027, n_samples: int = 4800) -> Path:
    """
    Generates a rotary bearing vibration dataset modeled on CWRU/IMS time-domain features:
    vibration_rms, vibration_peak, crest_factor, kurtosis, temperature, rpm -> fault_class.
    """
    rng = np.random.default_rng(seed)
    classes = ["healthy", "inner_race_fault", "outer_race_fault", "ball_fault"]
    probs = [0.55, 0.16, 0.16, 0.13]
    labels = rng.choice(classes, size=n_samples, p=probs)

    rows = []
    for label in labels:
        rpm = rng.normal(1520, 75)
        if label == "healthy":
            rms = np.clip(rng.normal(1.55, 0.35), 0.4, 2.8)
            crest = np.clip(rng.normal(2.9, 0.35), 2.0, 3.9)
            kurt = np.clip(rng.normal(3.0, 0.3), 2.1, 4.0)
            temp = np.clip(rng.normal(46.0, 4.0), 30.0, 62.0)
        elif label == "inner_race_fault":
            rms = np.clip(rng.normal(4.35, 0.7), 2.4, 7.5)
            crest = np.clip(rng.normal(5.1, 0.65), 3.4, 7.5)
            kurt = np.clip(rng.normal(6.4, 1.0), 3.9, 10.5)
            temp = np.clip(rng.normal(69.0, 6.0), 50.0, 88.0)
            rpm = rng.normal(1360, 95)
        elif label == "outer_race_fault":
            rms = np.clip(rng.normal(4.85, 0.75), 2.7, 8.2)
            crest = np.clip(rng.normal(4.4, 0.55), 3.2, 6.8)
            kurt = np.clip(rng.normal(5.5, 0.85), 3.6, 9.0)
            temp = np.clip(rng.normal(73.0, 5.5), 52.0, 92.0)
            rpm = rng.normal(1320, 90)
        else:  # ball_fault
            rms = np.clip(rng.normal(3.65, 0.65), 2.1, 6.4)
            crest = np.clip(rng.normal(4.9, 0.7), 3.3, 7.2)
            kurt = np.clip(rng.normal(7.1, 1.1), 4.2, 11.5)
            temp = np.clip(rng.normal(63.5, 5.5), 46.0, 84.0)
            rpm = rng.normal(1410, 85)

        peak = rms * crest
        rows.append(
            {
                "vibration_rms": round(float(rms), 3),
                "vibration_peak": round(float(peak), 3),
                "crest_factor": round(float(crest), 3),
                "kurtosis": round(float(kurt), 3),
                "temperature": round(float(temp), 2),
                "rpm": round(float(rpm), 1),
                "fault_class": label,
            }
        )

    out_path = DATASETS_DIR / "bearing_vibration_faults.csv"
    pd.DataFrame(rows).to_csv(out_path, index=False)
    return out_path


def generate_degradation_trajectories(seed: int = 2028, n_trajectories: int = 120) -> Path:
    """
    Generates grouped time-series degradation trajectories (each trajectory_id is a full run)
    so training/validation/testing splits can be grouped strictly by trajectory_id (zero leakage).
    """
    rng = np.random.default_rng(seed)
    records = []

    for traj_idx in range(n_trajectories):
        traj_id = f"TRAJ-{traj_idx:04d}"
        is_degrading = rng.random() < 0.55
        n_steps = int(rng.integers(36, 56))
        onset_tick = int(rng.integers(10, 22)) if is_degrading else 999
        rate = float(rng.uniform(0.025, 0.055)) if is_degrading else 0.0

        temp_base = float(rng.normal(45.5, 1.5))
        vib_base = float(rng.normal(1.5, 0.15))
        wear = float(rng.uniform(15.0, 60.0))
        d = 0.0

        # Precompute when threshold (vib >= 4.2 or temp >= 74.0) is breached in this trajectory
        ticks_series = []
        first_breach_tick = None

        for step in range(n_steps):
            if step >= onset_tick:
                d = min(1.0, d + rate + float(rng.normal(0.0, 0.004)))
            temp = temp_base + d * 34.0 + float(rng.normal(0, 0.9))
            vib = vib_base + d * 4.4 + float(rng.normal(0, 0.18))
            torque = 40.0 + d * 19.0 + float(rng.normal(0, 1.3))
            rpm = 1540.0 * (1.0 - d * 0.25) + float(rng.normal(0, 18.0))
            wear = min(240.0, wear + (0.6 if step < onset_tick else 2.2))
            motor_current = 12.6 + d * 7.5 + float(rng.normal(0, 0.4))

            if first_breach_tick is None and (vib >= 4.2 or temp >= 74.0):
                first_breach_tick = step

            ticks_series.append(
                {
                    "trajectory_id": traj_id,
                    "tick": step,
                    "temperature": round(temp, 3),
                    "vibration": round(vib, 3),
                    "torque": round(torque, 3),
                    "rpm": round(rpm, 2),
                    "tool_wear": round(wear, 2),
                    "motor_current": round(motor_current, 3),
                }
            )

        for row in ticks_series:
            if first_breach_tick is None:
                imminent_10 = 0
                ticks_to_breach = -1
            else:
                delta = first_breach_tick - row["tick"]
                ticks_to_breach = delta
                imminent_10 = 1 if delta <= 10 else 0

            row["ticks_to_breach"] = ticks_to_breach
            row["imminent_degradation_10ticks"] = imminent_10
            records.append(row)

    out_path = DATASETS_DIR / "degradation_trajectories.csv"
    pd.DataFrame(records).to_csv(out_path, index=False)
    return out_path


def main():
    ai4i_path = generate_ai4i_dataset()
    bearing_path = generate_bearing_vibration_dataset()
    traj_path = generate_degradation_trajectories()
    manifest = {
        "ai4i2020_industrial": str(ai4i_path.name),
        "bearing_vibration_faults": str(bearing_path.name),
        "degradation_trajectories": str(traj_path.name),
    }
    (DATASETS_DIR / "manifest.json").write_text(json.dumps(manifest, indent=2))
    print("Generated TwinSense datasets:", manifest)


if __name__ == "__main__":
    main()
