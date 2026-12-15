import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { evaluateOutcomeVerificationApi, fetchOutcomeVerifications } from '../../services/api';
import { RefreshCw } from 'lucide-react';

export const OutcomeVerificationView: React.FC = () => {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    try {
      const data = await fetchOutcomeVerifications();
      setItems(data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleEvaluate = async (id: string) => {
    await evaluateOutcomeVerificationApi(id, 'Varun (Outcome Verifier)');
    await loadData();
  };

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-5 text-zinc-100">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#121215] border border-zinc-800 rounded-2xl p-5">
        <div>
          <h1 className="text-base font-bold text-white">Outcome verification</h1>
          <p className="text-xs text-zinc-400 mt-0.5">Baseline vs. predicted vs. observed post-action metrics</p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <Link to="/recommendations" className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300">
            ← Recommendations
          </Link>
          <button
            onClick={loadData}
            className="px-3 py-1.5 rounded-lg bg-zinc-100 text-zinc-950 font-semibold flex items-center gap-1"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <div className="p-6 text-center text-xs text-zinc-400">Loading verifications...</div>
      ) : items.length === 0 ? (
        <div className="p-6 rounded-2xl bg-[#121215] border border-zinc-800 text-center text-xs text-zinc-400">
          No outcome verifications recorded yet.
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((v) => {
            const base = JSON.parse(v.baselineMetricsJson || '{}');
            const pred = JSON.parse(v.predictedMetricsJson || '{}');
            const obs = v.observedMetricsJson ? JSON.parse(v.observedMetricsJson) : null;
            const statusClass =
              v.verificationStatus === 'SUCCESSFUL'
                ? 'text-emerald-400'
                : v.verificationStatus === 'UNSUCCESSFUL'
                ? 'text-rose-400'
                : 'text-amber-400';

            return (
              <div key={v.id} className="bg-[#121215] border border-zinc-800 rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 font-mono text-xs">
                      <span className="font-bold text-white">{v.equipment?.equipmentId}</span>
                      <span className={`font-semibold ${statusClass}`}>{v.verificationStatus}</span>
                    </div>
                    <div className="text-xs text-zinc-400 mt-0.5">{v.maintenanceAction?.description}</div>
                  </div>
                  <button
                    onClick={() => handleEvaluate(v.id)}
                    className="px-3.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold"
                  >
                    Evaluate Outcome
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
                  <div className="bg-[#09090b] border border-zinc-800 rounded-xl p-3">
                    <div className="text-zinc-400 mb-1">Baseline</div>
                    <div>Health: {base.healthScore}%</div>
                    <div>Throughput: {base.effectiveCapacityPerHour} u/hr</div>
                  </div>
                  <div className="bg-[#09090b] border border-zinc-800 rounded-xl p-3">
                    <div className="text-zinc-400 mb-1">Predicted</div>
                    <div>Throughput: {pred.expectedThroughputPerHour} u/hr</div>
                    <div>Health: {pred.expectedHealthRecovery}%</div>
                  </div>
                  <div className="bg-[#09090b] border border-zinc-800 rounded-xl p-3">
                    <div className="text-zinc-400 mb-1">Observed</div>
                    {obs ? (
                      <>
                        <div>Health: {obs.observedHealthScore}%</div>
                        <div>Throughput: {obs.observedThroughputPerHour} u/hr</div>
                      </>
                    ) : (
                      <div className="text-zinc-500">Pending evaluation</div>
                    )}
                  </div>
                </div>

                <div className="text-xs text-zinc-400">{v.evidenceSummary}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
