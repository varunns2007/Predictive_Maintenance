from pathlib import Path
import sys
from fastapi.testclient import TestClient

ROOT_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT_DIR))

from app.main import app  # noqa: E402

client = TestClient(app)


def test_health_and_models_loaded():
    res = client.get("/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    for expected in [
        "isolation_forest_mfg",
        "random_forest_ai4i",
        "bearing_vibration_rf",
        "trajectory_horizon_rf",
    ]:
        assert expected in data["modelsLoaded"]


def test_healthy_vs_degrading_assembly_machine():
    healthy_payload = {
        "equipmentId": "ASM-001",
        "equipmentType": "Robotic Assembly Cell",
        "telemetry": {
            "temperature": 46.0,
            "vibration": 1.5,
            "rpm": 1540,
            "torque": 40.0,
            "toolWear": 45.0,
            "motorCurrent": 12.8,
        },
    }
    res_ok = client.post("/ml/analyze-machine", json=healthy_payload)
    assert res_ok.status_code == 200
    d_ok = res_ok.json()
    assert d_ok["status"] == "AVAILABLE"
    assert d_ok["sourceType"] == "MODEL_DERIVED"
    assert d_ok["anomaly"]["isAnomaly"] is False
    assert d_ok["classification"]["failureProbability"] < 0.35

    degrading_payload = {
        "equipmentId": "ASM-001",
        "equipmentType": "Robotic Assembly Cell",
        "telemetry": {
            "temperature": 78.5,
            "vibration": 5.6,
            "rpm": 1180,
            "torque": 58.0,
            "toolWear": 208.0,
            "motorCurrent": 21.5,
        },
        "history": [
            {"temperature": 55.0, "vibration": 2.4, "torque": 44.0, "rpm": 1480, "toolWear": 170.0, "motorCurrent": 14.5},
            {"temperature": 62.0, "vibration": 3.3, "torque": 48.0, "rpm": 1400, "toolWear": 182.0, "motorCurrent": 16.2},
            {"temperature": 68.5, "vibration": 4.1, "torque": 52.0, "rpm": 1310, "toolWear": 192.0, "motorCurrent": 18.0},
            {"temperature": 73.5, "vibration": 4.9, "torque": 55.0, "rpm": 1240, "toolWear": 200.0, "motorCurrent": 19.8},
            {"temperature": 78.5, "vibration": 5.6, "torque": 58.0, "rpm": 1180, "toolWear": 208.0, "motorCurrent": 21.5},
        ],
    }
    res_bad = client.post("/ml/analyze-machine", json=degrading_payload)
    assert res_bad.status_code == 200
    d_bad = res_bad.json()
    assert d_bad["anomaly"]["isAnomaly"] is True
    assert len(d_bad["anomaly"]["featureDeviations"]) == 6
    assert d_bad["classification"]["failureProbability"] > 0.5
    assert len(d_bad["classification"]["shapContributions"]) == 6
    assert d_bad["classification"]["bearingDiagnostics"]["status"] == "AVAILABLE"
    assert d_bad["horizon"]["imminentDegradationProbability"] > 0.5


def test_unsupported_equipment_returns_unavailable():
    crane_payload = {
        "equipmentId": "CRANE-MAX-101",
        "equipmentType": "Tower Crane",
        "telemetry": {
            "weight": 9500,
            "windSpeed": 25.0,
            "motorTemperature": 66.0,
        },
    }
    res = client.post("/ml/analyze-machine", json=crane_payload)
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "UNAVAILABLE"
    assert data["sourceType"] == "UNAVAILABLE"
    assert data["anomaly"]["status"] == "UNAVAILABLE"
    assert data["classification"]["status"] == "UNAVAILABLE"
