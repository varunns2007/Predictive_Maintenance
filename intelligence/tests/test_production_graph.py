from pathlib import Path
import sys
from fastapi.testclient import TestClient

ROOT_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT_DIR))

from app.main import app  # noqa: E402

client = TestClient(app)


def test_serial_bottleneck_distinguishes_root_from_symptoms():
    payload = {
        "windowSeconds": 3600.0,
        "machines": [
            {
                "equipmentId": "CNC-001",
                "name": "CNC Station",
                "stationOrder": 1,
                "nominalCapacityPerHour": 120,
                "nominalCycleTimeSec": 30,
                "currentCycleTimeSec": 30,
                "operatingStatus": "BLOCKED",
                "queueSize": 4,
                "predictedFailureProb": 0.03,
                "maintenanceDurationMins": 25,
            },
            {
                "equipmentId": "ASM-001",
                "name": "Assembly Station",
                "stationOrder": 2,
                "nominalCapacityPerHour": 100,
                "nominalCycleTimeSec": 36,
                "currentCycleTimeSec": 54,  # degraded to 66.67 u/hr
                "operatingStatus": "CRITICAL",
                "queueSize": 19,
                "predictedFailureProb": 0.78,
                "maintenanceDurationMins": 35,
            },
            {
                "equipmentId": "PKG-001",
                "name": "Packaging Station",
                "stationOrder": 3,
                "nominalCapacityPerHour": 110,
                "nominalCycleTimeSec": 32.73,
                "currentCycleTimeSec": 32.73,
                "operatingStatus": "STARVED",
                "queueSize": 0,
                "predictedFailureProb": 0.05,
                "maintenanceDurationMins": 20,
            },
        ],
        "dependencies": [
            {"upstreamEquipmentId": "CNC-001", "downstreamEquipmentId": "ASM-001", "bufferCapacity": 20, "currentWip": 19},
            {"upstreamEquipmentId": "ASM-001", "downstreamEquipmentId": "PKG-001", "bufferCapacity": 15, "currentWip": 0},
        ],
    }

    res = client.post("/production/analyze", json=payload)
    assert res.status_code == 200
    data = res.json()

    assert data["summary"]["nominalThroughputPerHour"] == 100.0
    assert data["summary"]["actualThroughputPerHour"] == 66.67
    assert data["summary"]["productionLossUnits"] == 33.33
    assert data["summary"]["rootBottleneckEquipmentId"] == "ASM-001"
    assert data["summary"]["affectedUpstream"] == ["CNC-001"]
    assert data["summary"]["affectedDownstream"] == ["PKG-001"]

    by_id = {m["equipmentId"]: m for m in data["machines"]}
    assert by_id["ASM-001"]["isRootConstraint"] is True
    assert by_id["CNC-001"]["roleClassification"] == "UPSTREAM_BLOCKING_SYMPTOM"
    assert by_id["PKG-001"]["roleClassification"] == "DOWNSTREAM_STARVATION_SYMPTOM"
    assert by_id["CNC-001"]["blockingDurationSec"] > 0
    assert by_id["PKG-001"]["starvationDurationSec"] > 0
