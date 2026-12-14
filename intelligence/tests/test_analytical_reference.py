"""
Deterministic 3-Machine Reference Scenario Verification:
Compares NetworkX analytical bottleneck & SimPy discrete-event throughput against
closed-form serial line capacity theory:
  Line Capacity = min(120, 100, 110) = 100 u/hr (800 units over 8 hours).
"""

from pathlib import Path
import sys

ROOT_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT_DIR))

from app.production_graph import analyze_production_line  # noqa: E402
from app.simpy_simulator import run_what_if_simulation  # noqa: E402


def test_deterministic_three_machine_analytical_alignment():
    machines = [
        {
            "equipmentId": "CNC-001",
            "name": "CNC Machining Station",
            "stationOrder": 1,
            "nominalCapacityPerHour": 120.0,
            "nominalCycleTimeSec": 30.0,
            "currentCycleTimeSec": 30.0,
            "operatingStatus": "NORMAL",
            "queueSize": 4,
            "predictedFailureProb": 0.0,
            "maintenanceDurationMins": 25,
            "maintenanceCostUsd": 1400,
            "alternativeResourceIds": [],
        },
        {
            "equipmentId": "ASM-001",
            "name": "Robotic Assembly Station",
            "stationOrder": 2,
            "nominalCapacityPerHour": 100.0,
            "nominalCycleTimeSec": 36.0,
            "currentCycleTimeSec": 36.0,
            "operatingStatus": "NORMAL",
            "queueSize": 4,
            "predictedFailureProb": 0.0,
            "maintenanceDurationMins": 35,
            "maintenanceCostUsd": 1850,
            "alternativeResourceIds": [],
        },
        {
            "equipmentId": "PKG-001",
            "name": "Packaging Station",
            "stationOrder": 3,
            "nominalCapacityPerHour": 110.0,
            "nominalCycleTimeSec": 32.73,
            "currentCycleTimeSec": 32.73,
            "operatingStatus": "NORMAL",
            "queueSize": 4,
            "predictedFailureProb": 0.0,
            "maintenanceDurationMins": 20,
            "maintenanceCostUsd": 1100,
            "alternativeResourceIds": [],
        },
    ]
    dependencies = [
        {"upstreamEquipmentId": "CNC-001", "downstreamEquipmentId": "ASM-001", "bufferCapacity": 20, "currentWip": 4},
        {"upstreamEquipmentId": "ASM-001", "downstreamEquipmentId": "PKG-001", "bufferCapacity": 15, "currentWip": 4},
    ]

    # 1. NetworkX analytical check: nominal line capacity = min(120, 100, 110) = 100 u/hr
    prod = analyze_production_line(machines, dependencies, window_seconds=3600.0)
    assert prod["summary"]["nominalThroughputPerHour"] == 100.0
    assert prod["summary"]["actualThroughputPerHour"] == 100.0
    assert prod["summary"]["rootBottleneckEquipmentId"] == "ASM-001"
    assert prod["summary"]["productionLossUnits"] == 0.0

    # 2. SimPy DES baseline check over 8h horizon: analytical output ~ 800 units (100 u/hr)
    sim = run_what_if_simulation(
        snapshot={"snapshotVersion": 1, "machines": machines, "dependencies": dependencies},
        target_equipment_id="ASM-001",
        horizon_hours=8.0,
        replications=3,
        seed=101,
        scenario_keys=["CONTINUE_NORMAL", "IMMEDIATE_PM"],
    )
    by_key = {s["scenarioKey"]: s for s in sim["scenarios"]}
    cont = by_key["CONTINUE_NORMAL"]
    pm = by_key["IMMEDIATE_PM"]

    # Within reasonable stochastic variance around analytical 100 u/hr (and 0-2 unplanned failures)
    assert 85.0 <= cont["throughputMean"] <= 105.0
    # Immediate PM takes 35 min (~0.583h) out of 8h -> analytical upper bound ~ (7.417/8)*100 = 92.7 u/hr
    assert 80.0 <= pm["throughputMean"] <= 96.0
