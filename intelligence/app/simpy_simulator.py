"""
SimPy Discrete-Event Production Simulation Laboratory.
Initializes each run from an immutable versioned factory snapshot (never mutating live state),
models serial machine processing, finite buffers, degradation/breakdown uncertainty across
seeded replications, repairs, and evaluates alternative operational scenarios.
"""

from typing import Any, Dict, List, Optional
import numpy as np
import simpy


SCENARIO_CATALOG = [
    ("CONTINUE_NORMAL", "Continue Normal Operation (Run-to-Risk)"),
    ("IMMEDIATE_PM", "Perform Immediate Preventive Maintenance"),
    ("REDUCE_SPEED", "Reduce Target Machine Speed (-20%)"),
    ("DELAY_MAINTENANCE", "Delay Maintenance by 4 Hours"),
    ("SHUTDOWN_MACHINE", "Controlled Machine Shutdown"),
    ("REPLACE_EQUIPMENT", "Replace / Major Overhaul Unit"),
    ("REDISTRIBUTE_WORKLOAD", "Redistribute Workload to Backup Resource"),
]


def _run_single_replication(
    machines: List[Dict[str, Any]],
    dependencies: List[Dict[str, Any]],
    target_id: str,
    scenario_key: str,
    horizon_hours: float,
    seed: int,
    params: Dict[str, Any],
) -> Dict[str, Any]:
    rng = np.random.default_rng(seed)
    env = simpy.Environment()
    horizon_sec = horizon_hours * 3600.0

    ordered = sorted(machines, key=lambda m: int(m.get("stationOrder") or 99))
    buf_caps: Dict[str, int] = {}
    init_wips: Dict[str, int] = {}
    for dep in dependencies:
        dst = dep["downstreamEquipmentId"]
        buf_caps[dst] = int(dep.get("bufferCapacity") or 15)
        init_wips[dst] = int(dep.get("currentWip") or 0)

    # Create finite-capacity buffer stores between serial machines
    stores: Dict[str, simpy.Store] = {}
    for idx, m in enumerate(ordered):
        code = m["equipmentId"]
        if idx > 0:
            cap = max(1, buf_caps.get(code, int(m.get("bufferCapacity") or 15)))
            st = simpy.Store(env, capacity=cap)
            seed_wip = min(cap, max(0, int(m.get("queueSize") or init_wips.get(code, 2))))
            for p in range(seed_wip):
                st.items.append(f"wip-{p}")
            stores[code] = st

    # Scenario configuration for target machine
    target_m = next((m for m in ordered if m["equipmentId"] == target_id), ordered[0])
    maint_mins = float(params.get("maintenanceDurationMins") or target_m.get("maintenanceDurationMins") or 35.0)
    maint_cost = float(params.get("maintenanceCostUsd") or target_m.get("maintenanceCostUsd") or 1850.0)
    replace_mins = float(params.get("replaceDurationMins") or 120.0)
    replace_cost = float(params.get("replaceCostUsd") or 8500.0)
    unplanned_repair_mins = float(params.get("unplannedRepairMins") or 95.0)
    unplanned_repair_cost = float(params.get("unplannedRepairCostUsd") or 4600.0)
    lost_unit_penalty = float(params.get("lostUnitMarginUsd") or 22.0)

    machine_stats: Dict[str, Dict[str, float]] = {
        m["equipmentId"]: {
            "processed": 0.0,
            "downtime_sec": 0.0,
            "busy_sec": 0.0,
            "unplanned_failures": 0.0,
        }
        for m in ordered
    }
    completed_line_units = 0
    total_direct_cost = 0.0

    # Determine initial downtime and cycle multiplier for target machine under scenario
    target_nom_cycle = float(target_m.get("nominalCycleTimeSec") or (3600.0 / float(target_m.get("nominalCapacityPerHour") or 100.0)))
    target_obs_cycle = float(target_m.get("currentCycleTimeSec") or target_nom_cycle)
    base_fail_prob_per_hr = float(target_m.get("predictedFailureProb") or 0.05)

    # Hourly hazard rate derived from predicted failure probability over horizon
    if scenario_key == "IMMEDIATE_PM":
        planned_down_sec = maint_mins * 60.0
        effective_target_cycle = target_nom_cycle
        hourly_fail_prob = 0.015
        total_direct_cost += maint_cost
    elif scenario_key == "REPLACE_EQUIPMENT":
        planned_down_sec = replace_mins * 60.0
        effective_target_cycle = target_nom_cycle * 0.96
        hourly_fail_prob = 0.005
        total_direct_cost += replace_cost
    elif scenario_key == "REDUCE_SPEED":
        speed_factor = float(params.get("speedReductionFactor") or 0.80)
        planned_down_sec = 0.0
        effective_target_cycle = max(target_obs_cycle, target_nom_cycle) / max(0.3, speed_factor)
        hourly_fail_prob = max(0.02, base_fail_prob_per_hr * 0.45)
        total_direct_cost += 250.0  # line re-tuning cost
    elif scenario_key == "DELAY_MAINTENANCE":
        planned_down_sec = 0.0
        effective_target_cycle = max(target_obs_cycle, target_nom_cycle * 1.35)
        hourly_fail_prob = min(0.92, max(0.35, base_fail_prob_per_hr * 1.35))
    elif scenario_key == "SHUTDOWN_MACHINE":
        planned_down_sec = horizon_sec
        effective_target_cycle = target_nom_cycle
        hourly_fail_prob = 0.0
        total_direct_cost += 300.0
    elif scenario_key == "REDISTRIBUTE_WORKLOAD":
        alts = target_m.get("alternativeResourceIds") or []
        planned_down_sec = maint_mins * 60.0 if alts else 0.0
        effective_target_cycle = target_nom_cycle * 1.05
        hourly_fail_prob = 0.04
        total_direct_cost += maint_cost + 400.0
    else:  # CONTINUE_NORMAL
        planned_down_sec = 0.0
        effective_target_cycle = max(target_obs_cycle, target_nom_cycle)
        hourly_fail_prob = max(0.04, base_fail_prob_per_hr)

    def station_process(idx: int, machine: Dict[str, Any]):
        nonlocal completed_line_units, total_direct_cost
        code = machine["equipmentId"]
        is_target = code == target_id
        nom_cycle = float(machine.get("nominalCycleTimeSec") or (3600.0 / float(machine.get("nominalCapacityPerHour") or 100.0)))
        cycle_sec = effective_target_cycle if is_target else float(machine.get("currentCycleTimeSec") or nom_cycle)
        fail_p_hr = hourly_fail_prob if is_target else max(0.01, float(machine.get("predictedFailureProb") or 0.02) * 0.25)

        if is_target and planned_down_sec > 0:
            wait = min(planned_down_sec, horizon_sec)
            machine_stats[code]["downtime_sec"] += wait
            yield env.timeout(wait)

        next_fail_check = 1800.0  # check stochastic failure every 30 simulated minutes
        while env.now < horizon_sec:
            if is_target and scenario_key == "SHUTDOWN_MACHINE":
                break

            # Pull from upstream buffer if not first station
            if idx > 0:
                item = yield stores[code].get()
            else:
                item = f"raw-{int(machine_stats[code]['processed'])}"

            # Stochastic failure check at 30-min intervals
            if env.now >= next_fail_check:
                next_fail_check += 1800.0
                p_half_hr = 1.0 - (1.0 - min(0.98, fail_p_hr)) ** 0.5
                if rng.random() < p_half_hr:
                    rep_sec = float(rng.normal(unplanned_repair_mins * 60.0, 900.0))
                    rep_sec = max(1200.0, min(rep_sec, horizon_sec - env.now))
                    machine_stats[code]["unplanned_failures"] += 1.0
                    machine_stats[code]["downtime_sec"] += rep_sec
                    total_direct_cost += unplanned_repair_cost
                    yield env.timeout(rep_sec)
                    if env.now >= horizon_sec:
                        break

            # Actual processing time with small stochastic jitter (+/- 4%)
            proc_time = max(5.0, float(cycle_sec * rng.uniform(0.96, 1.04)))
            if env.now + proc_time > horizon_sec:
                break
            yield env.timeout(proc_time)
            machine_stats[code]["busy_sec"] += proc_time
            machine_stats[code]["processed"] += 1.0

            if idx < len(ordered) - 1:
                next_code = ordered[idx + 1]["equipmentId"]
                yield stores[next_code].put(item)
            else:
                completed_line_units += 1

    for i, m in enumerate(ordered):
        env.process(station_process(i, m))

    env.run(until=horizon_sec)

    nominal_line_cap = min(float(m.get("nominalCapacityPerHour") or 100.0) for m in ordered)
    expected_nominal_units = nominal_line_cap * horizon_hours
    actual_throughput = completed_line_units / horizon_hours
    shortfall_units = max(0.0, expected_nominal_units - completed_line_units)
    total_cost = total_direct_cost + shortfall_units * lost_unit_penalty
    target_downtime_hrs = machine_stats[target_id]["downtime_sec"] / 3600.0

    final_queues = {code: len(st.items) for code, st in stores.items()}

    return {
        "completedUnits": completed_line_units,
        "throughputPerHour": actual_throughput,
        "downtimeHours": target_downtime_hrs,
        "estimatedCostUsd": total_cost,
        "unplannedFailures": machine_stats[target_id]["unplanned_failures"],
        "finalQueues": final_queues,
    }


def run_what_if_simulation(
    snapshot: Dict[str, Any],
    target_equipment_id: str,
    horizon_hours: float = 8.0,
    replications: int = 5,
    seed: int = 20260401,
    scenario_keys: Optional[List[str]] = None,
    params: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    machines = snapshot.get("machines", [])
    dependencies = snapshot.get("dependencies", [])
    if not machines:
        raise ValueError("Simulation snapshot must contain machines.")

    target_m = next((m for m in machines if m["equipmentId"] == target_equipment_id), None)
    if not target_m:
        raise ValueError(f"Target machine {target_equipment_id} not found in snapshot.")

    params = params or {}
    selected = [(k, lbl) for k, lbl in SCENARIO_CATALOG if not scenario_keys or k in scenario_keys]
    nominal_line_cap = min(float(m.get("nominalCapacityPerHour") or 100.0) for m in machines)
    base_risk = float(target_m.get("currentRisk") or 40.0)
    fail_prob = float(target_m.get("predictedFailureProb") or 0.1)
    constraints = target_m.get("operatingConstraints") or {}

    results: List[Dict[str, Any]] = []

    for s_idx, (key, label) in enumerate(selected):
        # Capability & physical feasibility check
        alts = target_m.get("alternativeResourceIds") or []
        if key == "REDISTRIBUTE_WORKLOAD" and len(alts) == 0:
            results.append(
                {
                    "scenarioKey": key,
                    "scenarioLabel": label,
                    "isCapable": False,
                    "capabilityReason": f"No compatible parallel backup resource registered for {target_equipment_id} in serial Line A.",
                    "replications": 0,
                    "throughputMean": 0.0,
                    "throughputMin": 0.0,
                    "throughputMax": 0.0,
                    "productionOutputMean": 0.0,
                    "downtimeHoursMean": 0.0,
                    "downtimeHoursMax": 0.0,
                    "estimatedCostUsd": 0.0,
                    "costMinUsd": 0.0,
                    "costMaxUsd": 0.0,
                    "machineRiskAfter": round(min(100.0, base_risk), 1),
                    "projectedTelemetry": {},
                    "simulatedTwinStates": [],
                    "assumptions": {
                        "horizonHours": horizon_hours,
                        "alternativeResources": alts,
                    },
                }
            )
            continue

        rep_outputs = []
        for r in range(replications):
            rep_seed = seed + s_idx * 100 + r
            rep_outputs.append(
                _run_single_replication(
                    machines=machines,
                    dependencies=dependencies,
                    target_id=target_equipment_id,
                    scenario_key=key,
                    horizon_hours=horizon_hours,
                    seed=rep_seed,
                    params=params,
                )
            )

        tputs = [o["throughputPerHour"] for o in rep_outputs]
        outs = [o["completedUnits"] for o in rep_outputs]
        downs = [o["downtimeHours"] for o in rep_outputs]
        costs = [o["estimatedCostUsd"] for o in rep_outputs]
        avg_unplanned = float(np.mean([o["unplannedFailures"] for o in rep_outputs]))

        # Projected observable machine state & risk after scenario
        latest_tel = target_m.get("latestTelemetry") or {}
        cur_temp = float(latest_tel.get("temperature") or 52.0)
        cur_vib = float(latest_tel.get("vibration") or 2.0)
        cur_rpm = float(latest_tel.get("rpm") or 1520.0)

        if key == "IMMEDIATE_PM":
            risk_after = max(8.0, base_risk * 0.25)
            proj_tel = {"temperature": 46.0, "vibration": 1.5, "rpm": 1540, "operatingStatus": "NORMAL"}
        elif key == "REPLACE_EQUIPMENT":
            risk_after = 6.0
            proj_tel = {"temperature": 43.0, "vibration": 1.2, "rpm": 1560, "operatingStatus": "NORMAL"}
        elif key == "REDUCE_SPEED":
            speed_factor = float(params.get("speedReductionFactor") or 0.80)
            proj_rpm = round(cur_rpm * speed_factor, 1)
            risk_after = max(14.0, base_risk * 0.62)
            proj_tel = {
                "temperature": round(max(45.0, cur_temp - 5.0), 1),
                "vibration": round(max(1.5, cur_vib * 0.82), 2),
                "rpm": proj_rpm,
                "operatingStatus": "WARNING" if proj_rpm < float(constraints.get("minRpm", 900)) else "NORMAL",
            }
        elif key == "DELAY_MAINTENANCE":
            risk_after = min(98.0, max(base_risk, 68.0 + fail_prob * 25.0))
            proj_tel = {
                "temperature": round(cur_temp + 12.5, 1),
                "vibration": round(cur_vib + 1.6, 2),
                "rpm": round(cur_rpm * 0.82, 1),
                "operatingStatus": "CRITICAL",
            }
        elif key == "SHUTDOWN_MACHINE":
            risk_after = 10.0
            proj_tel = {"temperature": 28.0, "vibration": 0.0, "rpm": 0.0, "operatingStatus": "SHUTDOWN"}
        else:  # CONTINUE_NORMAL
            risk_after = min(96.0, base_risk + avg_unplanned * 22.0 + fail_prob * 18.0)
            proj_tel = {
                "temperature": round(cur_temp + (8.0 if fail_prob > 0.4 else 1.5), 1),
                "vibration": round(cur_vib + (1.1 if fail_prob > 0.4 else 0.1), 2),
                "rpm": round(cur_rpm * (0.86 if fail_prob > 0.4 else 1.0), 1),
                "operatingStatus": "CRITICAL" if fail_prob > 0.5 else "NORMAL",
            }

        # Build isolated simulated 3D twin preview states (does not touch live TwinState)
        mean_tput = float(np.mean(tputs))
        sim_twins = []
        for m in machines:
            code = m["equipmentId"]
            is_t = code == target_equipment_id
            sim_twins.append(
                {
                    "equipmentId": code,
                    "operatingStatus": proj_tel["operatingStatus"] if is_t else ("STARVED" if mean_tput < 5 else "NORMAL"),
                    "effectiveCapacityPerHour": round(mean_tput if is_t else min(float(m.get("nominalCapacityPerHour") or 100.0), mean_tput), 1),
                    "isBottleneck": is_t and mean_tput < nominal_line_cap,
                    "simulatedQueue": rep_outputs[-1]["finalQueues"].get(code, int(m.get("queueSize") or 0)),
                }
            )

        results.append(
            {
                "scenarioKey": key,
                "scenarioLabel": label,
                "isCapable": True,
                "capabilityReason": None,
                "replications": replications,
                "throughputMean": round(mean_tput, 2),
                "throughputMin": round(float(np.min(tputs)), 2),
                "throughputMax": round(float(np.max(tputs)), 2),
                "productionOutputMean": round(float(np.mean(outs)), 1),
                "downtimeHoursMean": round(float(np.mean(downs)), 2),
                "downtimeHoursMax": round(float(np.max(downs)), 2),
                "estimatedCostUsd": round(float(np.mean(costs)), 2),
                "costMinUsd": round(float(np.min(costs)), 2),
                "costMaxUsd": round(float(np.max(costs)), 2),
                "machineRiskAfter": round(risk_after, 1),
                "projectedTelemetry": proj_tel,
                "simulatedTwinStates": sim_twins,
                "assumptions": {
                    "horizonHours": horizon_hours,
                    "replications": replications,
                    "seed": seed,
                    "nominalLineCapacityPerHour": nominal_line_cap,
                    "maintenanceDurationMins": float(params.get("maintenanceDurationMins") or target_m.get("maintenanceDurationMins") or 35.0),
                    "maintenanceCostUsd": float(params.get("maintenanceCostUsd") or target_m.get("maintenanceCostUsd") or 1850.0),
                    "avgSimulatedUnplannedFailures": round(avg_unplanned, 2),
                },
            }
        )

    return {
        "snapshotVersion": snapshot.get("snapshotVersion", 1),
        "targetEquipmentId": target_equipment_id,
        "horizonHours": horizon_hours,
        "replications": replications,
        "seed": seed,
        "scenarios": results,
    }
