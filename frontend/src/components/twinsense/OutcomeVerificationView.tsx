import React, { useEffect, useState } from 'react';
import {
  evaluateOutcomeVerificationApi,
  fetchOutcomeVerifications,
} from '../../services/api';
import { CheckCircle, RefreshCw } from 'lucide-react';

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
    <div className="p-6 space-y-6 bg-[#FFF9EB] min-h-screen text-[#2B0509]">
      <div className="flex items-center justify-between bg-[#FFFDF7] p-5 rounded-2xl border border-[#9FB2AC]/40 shadow-sm">
        <div>
          <h1 className="text-xl font-black text-[#5D0D18] flex items-center gap-2">
            <CheckCircle className="w-5 h-5" /> Maintenance Outcome Verification
          </h1>
          <p className="text-xs text-[#5D0D18]/70 font-semibold mt-0.5">
            Compares baseline, predicted, and observed post-action performance within defined observation windows and tolerances
          </p>
        </div>
        <button
          onClick={loadData}
          className="px-3.5 py-2 rounded-xl bg-[#5D0D18] text-[#FFF9EB] text-xs font-bold flex items-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {loading ? (
        <div className="p-6 text-center font-bold text-[#5D0D18]">Loading outcome verifications...</div>
      ) : items.length === 0 ? (
        <div className="p-8 rounded-2xl bg-[#FFFDF7] border border-[#9FB2AC]/40 text-center text-xs font-semibold">
          No maintenance outcome records yet. Approve and execute a simulated recommendation to create one.
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((v) => {
            const base = JSON.parse(v.baselineMetricsJson || '{}');
            const pred = JSON.parse(v.predictedMetricsJson || '{}');
            const obs = v.observedMetricsJson ? JSON.parse(v.observedMetricsJson) : null;
            const statusColor =
              v.verificationStatus === 'SUCCESSFUL'
                ? 'bg-emerald-100 text-emerald-800'
                : v.verificationStatus === 'UNSUCCESSFUL'
                ? 'bg-red-100 text-red-800'
                : v.verificationStatus === 'INCONCLUSIVE'
                ? 'bg-amber-100 text-amber-800'
                : 'bg-slate-200 text-slate-800';

            return (
              <div key={v.id} className="bg-[#FFFDF7] p-5 rounded-2xl border border-[#9FB2AC]/40 shadow-sm space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-black text-sm text-[#5D0D18]">{v.equipment?.equipmentId}</span>
                      <span className={`px-2.5 py-0.5 rounded-lg text-[10px] font-mono font-black ${statusColor}`}>
                        {v.verificationStatus}
                      </span>
                      <span className="text-[11px] font-mono opacity-75">
                        Window: {v.observationWindowMins}m • Tolerance: ±{v.tolerancePct}%
                      </span>
                    </div>
                    <div className="text-xs font-bold mt-1">{v.maintenanceAction?.description}</div>
                  </div>
                  <button
                    onClick={() => handleEvaluate(v.id)}
                    className="px-4 py-2 rounded-xl bg-[#5D0D18] text-[#FFF9EB] text-xs font-black"
                  >
                    Evaluate Observed Outcome
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-mono">
                  <div className="p-3 rounded-xl bg-[#FFF9EB] border border-[#9FB2AC]/30">
                    <div className="font-black text-[#5D0D18] mb-1">Baseline (Pre-Action)</div>
                    <div>Health: {base.healthScore}%</div>
                    <div>Throughput: {base.effectiveCapacityPerHour} u/hr</div>
                    <div>Risk: {base.currentRisk}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#FFF9EB] border border-[#9FB2AC]/30">
                    <div className="font-black text-[#5D0D18] mb-1">Predicted Outcome</div>
                    <div>Expected Throughput: {pred.expectedThroughputPerHour} u/hr</div>
                    <div>Expected Health: {pred.expectedHealthRecovery}%</div>
                    <div>Expected Risk: {pred.expectedRiskAfter}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#FFF9EB] border border-[#9FB2AC]/30">
                    <div className="font-black text-[#5D0D18] mb-1">Observed Post-Action</div>
                    {obs ? (
                      <>
                        <div>Observed Health: {obs.observedHealthScore}%</div>
                        <div>Observed Throughput: {obs.observedThroughputPerHour} u/hr</div>
                        <div>Status: {obs.observedOperatingStatus} ({obs.postActionSampleCount} samples)</div>
                      </>
                    ) : (
                      <div className="opacity-70">Click &quot;Evaluate Observed Outcome&quot; after recovery ticks</div>
                    )}
                  </div>
                </div>

                <div className="text-xs font-semibold text-[#5D0D18]">{v.evidenceSummary}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
