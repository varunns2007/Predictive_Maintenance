import React, { useEffect, useState } from 'react';
import { fetchProductionAnalysis } from '../../services/api';
import { AlertTriangle, RefreshCw } from 'lucide-react';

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
      setError(err?.response?.data?.reason || err?.message || 'Production graph service unavailable');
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
    <div className="p-6 max-w-5xl mx-auto space-y-5 text-zinc-100">
      <div className="flex items-center justify-between bg-[#121215] border border-zinc-800 rounded-2xl p-5">
        <div>
          <h1 className="text-base font-bold text-white">Production &amp; bottleneck analysis</h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Root constraint isolation vs. upstream blockage and downstream starvation
          </p>
        </div>
        <button
          onClick={loadAnalysis}
          className="px-3.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-medium flex items-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Recompute
        </button>
      </div>

      {loading && <div className="p-6 text-center text-xs text-zinc-400">Analyzing dependency graph...</div>}

      {error && (
        <div className="p-4 rounded-xl bg-amber-950/40 border border-amber-700/50 text-amber-300 text-xs">
          UNAVAILABLE: {error}
        </div>
      )}

      {summary && (
        <div className="bg-[#121215] border border-zinc-800 rounded-2xl p-5 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="bg-[#09090b] border border-zinc-800 rounded-xl p-4">
              <div className="text-xs text-zinc-400">Throughput</div>
              <div className="text-2xl font-bold font-mono text-white mt-1">
                {summary.actualThroughputPerHour} / {summary.nominalThroughputPerHour} u/hr
              </div>
            </div>
            <div className="bg-[#09090b] border border-zinc-800 rounded-xl p-4">
              <div className="text-xs text-zinc-400">Line OEE</div>
              <div className="text-2xl font-bold font-mono text-white mt-1">
                {summary.lineOeePct ?? 'N/A'}%
              </div>
            </div>
            <div className="bg-[#09090b] border border-zinc-800 rounded-xl p-4">
              <div className="text-xs text-zinc-400">Root bottleneck</div>
              <div className="text-2xl font-bold font-mono text-orange-400 mt-1">
                {summary.rootBottleneckEquipmentId}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {edges.map((e: any) => (
              <div key={`${e.upstream}-${e.downstream}`} className="bg-[#09090b] border border-zinc-800 rounded-xl p-3.5 space-y-2">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-zinc-200">{e.upstream} → {e.downstream}</span>
                  <span className="text-zinc-400">Buffer {e.currentWip}/{e.bufferCapacity}</span>
                </div>
                <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${e.bufferUtilizationPct >= 80 ? 'bg-red-500' : 'bg-emerald-500'}`}
                    style={{ width: `${e.bufferUtilizationPct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-zinc-800 text-zinc-500 font-mono text-[11px]">
                  <th className="py-2">Machine</th>
                  <th>Role</th>
                  <th>Capacity</th>
                  <th>Utilization</th>
                  <th>Blocked / Starved</th>
                  <th>OEE</th>
                </tr>
              </thead>
              <tbody>
                {machines.map((m: any) => (
                  <tr key={m.equipmentId} className="border-b border-zinc-800/60 font-mono">
                    <td className="py-2.5 font-bold text-white">{m.equipmentId}</td>
                    <td>
                      <span className={`text-[11px] ${m.isRootConstraint ? 'text-orange-400 font-semibold' : m.isSymptom ? 'text-amber-300' : 'text-emerald-400'}`}>
                        {m.isRootConstraint ? 'Root constraint' : m.isSymptom ? 'Downstream/Upstream symptom' : 'Normal'}
                      </span>
                    </td>
                    <td className="text-zinc-300">{m.intrinsicCapacityPerHour}/{m.nominalCapacityPerHour} u/hr</td>
                    <td className="text-zinc-300">{m.utilizationPct}%</td>
                    <td className="text-zinc-400">{m.blockingDurationSec}s / {m.starvationDurationSec}s</td>
                    <td className="text-zinc-300">{m.oeePct ?? 'N/A'}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-start gap-2.5 text-xs text-zinc-400 pt-2 border-t border-zinc-800">
            <AlertTriangle className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
            <span>{summary.rootBottleneckReason}</span>
          </div>
        </div>
      )}
    </div>
  );
};
