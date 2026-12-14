from pathlib import Path
import sys
from fastapi.testclient import TestClient

ROOT_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT_DIR))

from app.main import app  # noqa: E402

client = TestClient(app)


def _sample_snapshot(fail_prob: float = 0.72):
    return {
        "snapshotVersion": 7,
        "machines": [
            {
                "equipmentId": "CNC-001",
                "stationOrder": 1,
                "nominalCapacityPerHour": 120,
                "nominalCycleTimeSec": 30,
                "currentCycleTimeSec": 30,
                "queueSize": 4,
                "currentRisk": 12.0,
                "predictedFailureProb": 0.02,
                "maintenanceDurationMins": 25,
                "maintenanceCostUsd": 1400,
                "alternativeResourceIds": [],
                "operatingConstraints": {"minRpm": 800, "maxRpm": 2400},
                "latestTelemetry": {"temperature": 45.0, "vibration": 1.4, "rpm": 1680},
            },
            {
                "equipmentId": "ASM-001",
                "stationOrder": 2,
                "nominalCapacityPerHour": 100,
                "nominalCycleTimeSec": 36,
                "currentCycleTimeSec": 50,  # degraded
                "queueSize": 10,
                "currentRisk": 68.0,
                "predictedFailureProb": fail_prob,
                "maintenanceDurationMins": 35,
                "maintenanceCostUsd": 1850,
                "alternativeResourceIds": [],
                "operatingConstraints": {"minRpm": 900, "maxRpm": 2100, "maxTemperatureC": 80.0, "maxVibrationMmS": 5.0},
                "latestTelemetry": {"temperature": 74.0, "vibration": 4.5, "rpm": 1250},
            },
            {
                "equipmentId": "PKG-001",
                "stationOrder": 3,
                "nominalCapacityPerHour": 110,
                "nominalCycleTimeSec": 32.73,
                "currentCycleTimeSec": 32.73,
                "queueSize": 2,
                "currentRisk": 14.0,
                "predictedFailureProb": 0.03,
                "maintenanceDurationMins": 20,
                "maintenanceCostUsd": 1100,
                "alternativeResourceIds": [],
                "operatingConstraints": {"minRpm": 950, "maxRpm": 2200},
                "latestTelemetry": {"temperature": 39.0, "vibration": 1.2, "rpm": 1600},
            },
        ],
        "dependencies": [
            {"upstreamEquipmentId": "CNC-001", "downstreamEquipmentId": "ASM-001", "bufferCapacity": 20, "currentWip": 10},
            {"upstreamEquipmentId": "ASM-001", "downstreamEquipmentId": "PKG-001", "bufferCapacity": 15, "currentWip": 2},
        ],
    }


def test_simpy_what_if_is_reproducible_and_models_scenarios():
    payload = {
        "snapshot": _sample_snapshot(),
        "targetEquipmentId": "ASM-001",
        "horizonHours": 8.0,
        "replications": 4,
        "seed": 4242,
    }
    res1 = client.post("/simulate/what-if", json=payload)
    res2 = client.post("/simulate/what-if", json=payload)
    assert res1.status_code == 200
    assert res2.status_code == 200
    assert res1.json() == res2.json()  # Reproducible seeded SimPy replications

    scenarios = {s["scenarioKey"]: s for s in res1.json()["scenarios"]}
    assert len(scenarios) == 7

    # Immediate PM outperforms shutdown and has bounded uncertainty intervals
    pm = scenarios["IMMEDIATE_PM"]
    shut = scenarios["SHUTDOWN_MACHINE"]
    redist = scenarios["REDISTRIBUTE_WORKLOAD"]
    assert pm["isCapable"] is True
    assert pm["throughputMin"] <= pm["throughputMean"] <= pm["throughputMax"]
    assert pm["productionOutputMean"] > 600
    assert shut["productionOutputMean"] <= 2.0  # Only pre-existing downstream WIP in PKG-001 buffer finishes
    assert shut["downtimeHoursMean"] == 8.0
    assert redist["isCapable"] is False  # No compatible backup resource for serial ASM-001
