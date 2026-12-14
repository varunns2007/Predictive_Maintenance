import React, { useEffect, useState } from 'react';
import {
  approveRecommendationApi,
  executeSimulatedRecommendationApi,
  fetchRecommendations,
  rejectRecommendationApi,
} from '../../services/api';
import { CheckCircle2, PlayCircle, ShieldCheck, XCircle } from 'lucide-react';

export const RecommendationsView: React.FC = () => {
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<string | null>(null);

  const loadData = async () => {
    try {
      const data = await fetchRecommendations();
      setRecommendations(data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleApprove = async (id: string) => {
    await approveRecommendationApi(id, 'Varun (Operations Lead)');
    setBanner('Recommendation approved and logged to SHA-256 audit chain. Ready for simulated execution.');
    await loadData();
  };

  const handleReject = async (id: string) => {
    await rejectRecommendationApi(id, 'Varun (Operations Lead)');
    setBanner('Recommendation rejected and logged to SHA-256 audit chain.');
    await loadData();
  };

  const handleExecuteSimulated = async (id: string) => {
    await executeSimulatedRecommendationApi(id, 'Varun (Operations Lead)');
    setBanner('Simulated maintenance action launched! Pending Outcome Verification created.');
    await loadData();
  };

  return (
    <div className="p-6 space-y-6 bg-[#FFF9EB] min-h-screen text-[#2B0509]">
      <div className="bg-[#FFFDF7] p-5 rounded-2xl border border-[#9FB2AC]/40 shadow-sm">
        <h1 className="text-xl font-black text-[#5D0D18] flex items-center gap-2">
          <ShieldCheck className="w-5 h-5" /> Decision Recommendations &amp; Human Approval Gate
        </h1>
        <p className="text-xs text-[#5D0D18]/70 font-semibold mt-0.5">
          All operational decisions require authorized human approval. Only simulated prototype actions are executed here—never real physical machinery.
        </p>
      </div>

      {banner && (
        <div className="p-3.5 rounded-xl bg-emerald-100 border border-emerald-400 text-emerald-900 text-xs font-bold">
          {banner}
        </div>
      )}

      {loading ? (
        <div className="p-6 text-center font-bold text-[#5D0D18]">Loading recommendations...</div>
      ) : recommendations.length === 0 ? (
        <div className="p-8 rounded-2xl bg-[#FFFDF7] border border-[#9FB2AC]/40 text-center text-xs font-semibold">
          No recommendations generated yet. Run a simulation in the What-If Simulation Laboratory first.
        </div>
      ) : (
        <div className="space-y-4">
          {recommendations.map((rec) => (
            <div key={rec.id} className="bg-[#FFFDF7] p-5 rounded-2xl border border-[#9FB2AC]/40 shadow-sm space-y-3">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-black text-[#5D0D18]">{rec.equipment?.equipmentId}</span>
                    <span className="px-2 py-0.5 rounded bg-[#5D0D18]/10 text-[#5D0D18] font-mono text-[10px] font-bold">
                      {rec.status}
                    </span>
                  </div>
                  <h2 className="text-base font-black text-[#5D0D18] mt-1">{rec.title}</h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {rec.status === 'PENDING_APPROVAL' && (
                    <>
                      <button
                        onClick={() => handleApprove(rec.id)}
                        className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-4 h-4" /> Approve Decision
                      </button>
                      <button
                        onClick={() => handleReject(rec.id)}
                        className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold flex items-center gap-1.5"
                      >
                        <XCircle className="w-4 h-4" /> Reject
                      </button>
                    </>
                  )}
                  {rec.status === 'APPROVED' && (
                    <button
                      onClick={() => handleExecuteSimulated(rec.id)}
                      className="px-4 py-2 rounded-xl bg-[#5D0D18] text-[#FFF9EB] text-xs font-black flex items-center gap-1.5"
                    >
                      <PlayCircle className="w-4 h-4" /> Execute Simulated Action
                    </button>
                  )}
                </div>
              </div>

              <div className="text-xs leading-relaxed bg-[#FFF9EB] p-3.5 rounded-xl border border-[#9FB2AC]/30 space-y-1">
                <div><strong>Rationale:</strong> {rec.rationale}</div>
                <div><strong>Trade-offs:</strong> {rec.tradeOffs}</div>
                {rec.approvedBy && (
                  <div className="font-mono text-[11px] text-[#5D0D18]">
                    Approved by {rec.approvedBy} at {new Date(rec.approvedAt).toLocaleString()}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
