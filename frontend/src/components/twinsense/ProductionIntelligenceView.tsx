import React, { useEffect, useState } from 'react';
import { fetchProductionAnalysis } from '../../services/api';
import { GitBranch, RefreshCw, ShieldAlert } from 'lucide-react';

export const ProductionIntelligenceView: React.FC = () => {
  const [analysis, setAnalysis] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalysis = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchProductionAnalysis(true);
      setAnalysis(res);
    } catch (err: any) {
      setError(err?.response?.data?.reason || err?.message || 'Python NetworkX service unavailable');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalysis();
  }, []);

  const summary = analysis?.summary;
  const machines = analysis?.machines || [];
  const edges = analysis?.graph?.edges || [];

  return (
    <div className="p-6 space-y-6 bg-[#FFF9EB] min-h-screen text-[#2B0509]">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#FFFDF7] p-5 rounded-2xl border border-[#9FB2AC]/40 shadow-sm">
        <div>
          <h1 className="text-xl font-black text-[#5D0D18] flex items-center gap-2">
            <GitBranch className="w-5 h-5" /> Production Intelligence &amp; Bottleneck Analysis (NetworkX)
          </h1>
          <p className="text-xs text-[#5D0D18]/70 font-semibold mt-0.5">
            Distinguishes root production constraints from upstream blockage &amp; downstream starvation symptoms
          </p>
        </div>
        <button
          onClick={loadAnalysis}
          className="px-4 py-2 rounded-xl bg-[#5D0D18] text-[#FFF9EB] text-xs font-black flex items-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Recompute Graph
        </button>
      </div>

      {loading && <div className="p-6 text-center font-bold text-[#5D0D18]">Computing NetworkX production graph...</div>}

      {error && (
        <div className="p-5 rounded-2xl bg-amber-100 border border-amber-400 text-amber-950 text-xs font-bold">
          UNAVAILABLE: {error}
        </div>
      )}

      {summary && (
        <>
          {/* Root Constraint Banner */}
          <div className="p-5 rounded-2xl bg-[#5D0D18] text-[#FFF9EB] flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-md">
            <div>
              <div className="text-[10px] font-mono uppercase text-[#9FB2AC] flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-amber-300" /> Root Production Constraint Identified
              </div>
              <div className="text-lg font-black mt-1">{summary.rootBottleneckEquipmentId}: {summary.rootBottleneckReason}</div>
              <div className="text-xs opacity-85 mt-1">
                Affected Upstream: <strong>{summary.affectedUpstream?.join(', ') || 'None'}</strong> • Affected Downstream: <strong>{summary.affectedDownstream?.join(', ') || 'None'}</strong>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3 text-center font-mono bg-[#320409] p-3 rounded-xl">
              <div>
                <div className="text-[10px] opacity-75">Throughput</div>
                <div className="text-sm font-black">{summary.actualThroughputPerHour} u/hr</div>
              </div>
              <div>
                <div className="text-[10px] opacity-75">Loss/hr</div>
                <div className="text-sm font-black text-amber-300">{summary.productionLossUnits} u</div>
              </div>
              <div>
                <div className="text-[10px] opacity-75">Line OEE</div>
                <div className="text-sm font-black">{summary.lineOeePct ?? 'N/A'}%</div>
              </div>
            </div>
          </div>

          {/* Buffer & Dependency Edges */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {edges.map((e: any) => (
              <div key={`${e.upstream}-${e.downstream}`} className="bg-[#FFFDF7] p-4 rounded-2xl border border-[#9FB2AC]/40">
                <div className="flex items-center justify-between text-xs font-mono font-black text-[#5D0D18]">
                  <span>{e.upstream} → {e.downstream}</span>
                  <span>WIP: {e.currentWip} / {e.bufferCapacity} ({e.bufferUtilizationPct}%)</span>
                </div>
                <div className="w-full h-2.5 bg-[#FFF9EB] rounded-full overflow-hidden mt-2 border border-[#9FB2AC]/40">
                  <div
                    className={`h-full ${e.bufferUtilizationPct >= 80 ? 'bg-red-600' : 'bg-[#5D0D18]'}`}
                    style={{ width: `${e.bufferUtilizationPct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Machine Breakdown Table */}
          <div className="bg-[#FFFDF7] p-5 rounded-2xl border border-[#9FB2AC]/40 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-[#9FB2AC]/40 font-mono text-[10px] uppercase text-[#5D0D18]">
                  <th className="py-2">Machine</th>
                  <th>Role Classification</th>
                  <th>Status</th>
                  <th>Capacity (Eff/Nom)</th>
                  <th>Cycle (s)</th>
                  <th>Utilization</th>
                  <th>Blocking</th>
                  <th>Starvation</th>
                  <th>Downtime</th>
                  <th>OEE</th>
                </tr>
              </thead>
              <tbody>
                {machines.map((m: any) => (
                  <tr key={m.equipmentId} className="border-b border-[#9FB2AC]/20 font-mono">
                    <td className="py-2.5 font-black text-[#5D0D18]">{m.equipmentId}</td>
                    <td>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          m.isRootConstraint
                            ? 'bg-red-100 text-red-800'
                            : m.isSymptom
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {m.roleClassification}
                      </span>
                    </td>
                    <td>{m.operatingStatus}</td>
                    <td>{m.intrinsicCapacityPerHour} / {m.nominalCapacityPerHour}</td>
                    <td>{m.actualCycleTimeSec}s</td>
                    <td>{m.utilizationPct}%</td>
                    <td>{m.blockingDurationSec}s</td>
                    <td>{m.starvationDurationSec}s</td>
                    <td>{m.downtimeSec}s</td>
                    <td>{m.oeePct ?? 'N/A'}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};
