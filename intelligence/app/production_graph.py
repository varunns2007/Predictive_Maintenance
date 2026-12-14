"""
NetworkX-based Production Dependency Graph & Bottleneck Intelligence Engine.
Distinguishes root production constraints from upstream blockage & downstream starvation symptoms,
computes consistent line/machine metrics (throughput, cycle time, utilization, WIP, queue,
blocking, starvation, downtime, production loss, OEE), and predicts degradation impact
from explicit capacity & failure probability assumptions.
"""

from typing import Any, Dict, List, Optional
import networkx as nx


def analyze_production_line(
    machines: List[Dict[str, Any]],
    dependencies: List[Dict[str, Any]],
    window_seconds: float = 3600.0,
    quality_ratio: Optional[float] = 0.985,
) -> Dict[str, Any]:
    if not machines:
        raise ValueError("At least one machine is required for production graph analysis.")

    G = nx.DiGraph()
    machine_map: Dict[str, Dict[str, Any]] = {}

    for m in machines:
        code = m["equipmentId"]
        machine_map[code] = m
        G.add_node(code, **m)

    for dep in dependencies:
        u = dep["upstreamEquipmentId"]
        v = dep["downstreamEquipmentId"]
        if u in machine_map and v in machine_map:
            G.add_edge(
                u,
                v,
                bufferCapacity=int(dep.get("bufferCapacity", 15)),
                currentWip=int(dep.get("currentWip", 0)),
                dependencyType=dep.get("dependencyType", "SERIAL"),
                isCriticalPath=bool(dep.get("isCriticalPath", True)),
            )

    if not nx.is_directed_acyclic_graph(G):
        raise ValueError("Production dependency graph contains a cycle.")

    topo_order = list(nx.topological_sort(G))

    # Nominal line bottleneck = minimum nominal capacity along the serial graph
    nominal_line_throughput = min(float(machine_map[c].get("nominalCapacityPerHour") or 100.0) for c in topo_order)

    # Effective capacity per machine (before upstream/downstream starvation/blockage symptoms)
    intrinsic_caps: Dict[str, float] = {}
    actual_cycles: Dict[str, float] = {}
    down_machines: List[str] = []

    for code in topo_order:
        m = machine_map[code]
        nom_cap = float(m.get("nominalCapacityPerHour") or 100.0)
        nom_cycle = float(m.get("nominalCycleTimeSec") or (3600.0 / nom_cap))
        status = str(m.get("operatingStatus") or "NORMAL").upper()
        obs_cycle = float(m.get("currentCycleTimeSec") or nom_cycle)

        if status in ("BREAKDOWN", "MAINTENANCE", "SHUTDOWN"):
            eff_cap = 0.0
            down_machines.append(code)
        elif status in ("BLOCKED", "STARVED"):
            # Symptom states: intrinsic machine mechanical capability remains nominal/observed
            eff_cap = min(nom_cap, 3600.0 / max(obs_cycle, nom_cycle))
        else:
            eff_cap = min(nom_cap, 3600.0 / max(obs_cycle, 1.0))

        intrinsic_caps[code] = round(eff_cap, 2)
        actual_cycles[code] = round(obs_cycle if eff_cap > 0 else 0.0, 2)

    # Root constraint identification:
    # A machine whose intrinsic capacity is lowest (or 0 due to breakdown/maintenance) is the root constraint,
    # NOT a machine that is merely BLOCKED upstream or STARVED downstream.
    root_code = min(topo_order, key=lambda c: (intrinsic_caps[c], float(machine_map[c].get("stationOrder") or 99)))
    root_cap = intrinsic_caps[root_code]
    actual_line_throughput = root_cap

    affected_upstream = list(nx.ancestors(G, root_code))
    affected_downstream = list(nx.descendants(G, root_code))

    # Propagate serial flow & compute per-machine blocking, starvation, downtime, utilization, OEE
    total_wip = sum(int(machine_map[c].get("queueSize") or 0) for c in topo_order)
    per_machine_metrics: List[Dict[str, Any]] = []

    for code in topo_order:
        m = machine_map[code]
        nom_cap = float(m.get("nominalCapacityPerHour") or 100.0)
        nom_cycle = float(m.get("nominalCycleTimeSec") or (3600.0 / nom_cap))
        intr_cap = intrinsic_caps[code]
        status = str(m.get("operatingStatus") or "NORMAL").upper()
        queue_len = int(m.get("queueSize") or 0)

        # Outgoing buffer saturation check (causes upstream blockage)
        out_edges = list(G.out_edges(code, data=True))
        in_edges = list(G.in_edges(code, data=True))

        blocking_sec = 0.0
        starvation_sec = 0.0
        downtime_sec = 0.0

        if status in ("BREAKDOWN", "MAINTENANCE", "SHUTDOWN"):
            downtime_sec = window_seconds

        # Upstream of root constraint gets blocked if its intrinsic rate > root rate and downstream buffer fills
        if code in affected_upstream:
            for _, dst, edata in out_edges:
                buf_cap = max(1, int(edata.get("bufferCapacity", 15)))
                wip = int(machine_map[dst].get("queueSize") or edata.get("currentWip", 0))
                if intr_cap > actual_line_throughput:
                    excess_frac = max(0.0, (intr_cap - actual_line_throughput) / max(intr_cap, 1.0))
                    fill_factor = min(1.0, wip / buf_cap)
                    if status == "BLOCKED" or root_cap == 0:
                        blocking_sec = round(window_seconds * max(fill_factor, 0.5 if root_cap == 0 else excess_frac), 1)
                    else:
                        blocking_sec = round(window_seconds * excess_frac * fill_factor, 1)

        # Downstream of root constraint gets starved when root throughput < downstream intrinsic capacity
        if code in affected_downstream and intr_cap > actual_line_throughput:
            deficit_frac = max(0.0, (intr_cap - actual_line_throughput) / max(intr_cap, 1.0))
            if status == "STARVED" or root_cap == 0:
                starvation_sec = round(window_seconds * (1.0 if root_cap == 0 else deficit_frac), 1)
            else:
                starvation_sec = round(window_seconds * deficit_frac * (1.0 if queue_len <= 1 else 0.4), 1)

        effective_run_sec = max(0.0, window_seconds - downtime_sec - blocking_sec - starvation_sec)
        utilization_pct = round(
            min(100.0, (actual_line_throughput / max(intr_cap, 1e-6)) * 100.0) if intr_cap > 0 else 0.0,
            2,
        )

        # Machine-level OEE when quality measurement is provided
        oee_pct = None
        if quality_ratio is not None and nom_cap > 0:
            availability = max(0.0, (window_seconds - downtime_sec) / window_seconds)
            performance = min(1.0, actual_line_throughput / nom_cap) if availability > 0 else 0.0
            oee_pct = round(availability * performance * quality_ratio * 100.0, 2)

        is_symptom = (code in affected_upstream and blocking_sec > 0) or (code in affected_downstream and starvation_sec > 0)
        role_classification = (
            "ROOT_CONSTRAINT"
            if code == root_code
            else ("DOWNSTREAM_STARVATION_SYMPTOM" if code in affected_downstream and starvation_sec > 0 else
                  ("UPSTREAM_BLOCKING_SYMPTOM" if code in affected_upstream and blocking_sec > 0 else "NORMAL_FLOW"))
        )

        # Predicted production impact from explicit failure probability & repair duration assumptions
        fail_prob = float(m.get("predictedFailureProb") or 0.0)
        repair_mins = float(m.get("maintenanceDurationMins") or 30.0)
        expected_downtime_hours = fail_prob * (repair_mins / 60.0)
        expected_lost_units_per_hour = round(actual_line_throughput * min(1.0, expected_downtime_hours), 2)

        per_machine_metrics.append(
            {
                "equipmentId": code,
                "name": m.get("name", code),
                "stationOrder": m.get("stationOrder"),
                "operatingStatus": status,
                "nominalCapacityPerHour": nom_cap,
                "intrinsicCapacityPerHour": intr_cap,
                "effectiveLineContributionPerHour": actual_line_throughput if intr_cap > 0 else 0.0,
                "nominalCycleTimeSec": round(nom_cycle, 2),
                "actualCycleTimeSec": actual_cycles[code],
                "utilizationPct": utilization_pct,
                "queueLength": queue_len,
                "blockingDurationSec": blocking_sec,
                "starvationDurationSec": starvation_sec,
                "downtimeSec": downtime_sec,
                "oeePct": oee_pct,
                "isRootConstraint": code == root_code,
                "isSymptom": is_symptom,
                "roleClassification": role_classification,
                "predictedFailureProb": round(fail_prob, 4),
                "impactAssumptions": {
                    "repairDurationMins": repair_mins,
                    "expectedDowntimeHours": round(expected_downtime_hours, 3),
                    "expectedProductionLossUnits": expected_lost_units_per_hour,
                },
            }
        )

    line_loss_units = round(max(0.0, (nominal_line_throughput - actual_line_throughput) * (window_seconds / 3600.0)), 2)
    root_downtime = next((pm["downtimeSec"] for pm in per_machine_metrics if pm["equipmentId"] == root_code), 0.0)
    line_oee = None
    if quality_ratio is not None and nominal_line_throughput > 0:
        avail = max(0.0, (window_seconds - root_downtime) / window_seconds)
        perf = min(1.0, actual_line_throughput / nominal_line_throughput) if avail > 0 else 0.0
        line_oee = round(avail * perf * quality_ratio * 100.0, 2)

    root_machine = machine_map[root_code]
    root_reason = (
        f"{root_code} ({root_machine.get('operatingStatus', 'NORMAL')}) limits line throughput to "
        f"{actual_line_throughput:.1f} u/hr vs nominal {nominal_line_throughput:.1f} u/hr."
    )

    edges_summary = [
        {
            "upstream": u,
            "downstream": v,
            "bufferCapacity": d["bufferCapacity"],
            "currentWip": int(machine_map[v].get("queueSize") or d["currentWip"]),
            "bufferUtilizationPct": round(
                min(100.0, (int(machine_map[v].get("queueSize") or d["currentWip"]) / max(1, d["bufferCapacity"])) * 100.0),
                1,
            ),
            "dependencyType": d["dependencyType"],
            "isCriticalPath": d["isCriticalPath"],
        }
        for u, v, d in G.edges(data=True)
    ]

    return {
        "graph": {
            "nodes": topo_order,
            "edges": edges_summary,
            "isDag": True,
        },
        "summary": {
            "windowSeconds": window_seconds,
            "nominalThroughputPerHour": round(nominal_line_throughput, 2),
            "actualThroughputPerHour": round(actual_line_throughput, 2),
            "productionLossUnits": line_loss_units,
            "totalWip": total_wip,
            "lineCycleTimeSec": round(3600.0 / actual_line_throughput, 2) if actual_line_throughput > 0 else 0.0,
            "lineOeePct": line_oee,
            "rootBottleneckEquipmentId": root_code,
            "rootBottleneckReason": root_reason,
            "affectedUpstream": affected_upstream,
            "affectedDownstream": affected_downstream,
        },
        "machines": per_machine_metrics,
    }
