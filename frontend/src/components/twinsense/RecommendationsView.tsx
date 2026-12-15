import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  approveRecommendationApi,
  executeSimulatedRecommendationApi,
  fetchRecommendations,
  rejectRecommendationApi,
} from '../../services/api';
import { CheckCircle2, PlayCircle, XCircle } from 'lucide-react';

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
    setBanner('Recommendation approved.');
    await loadData();
  };

  const handleReject = async (id: string) => {
    await rejectRecommendationApi(id, 'Varun (Operations Lead)');
    setBanner('Recommendation rejected.');
    await loadData();
  };

  const handleExecute = async (id: string) => {
    await executeSimulatedRecommendationApi(id, 'Varun (Operations Lead)');
    setBanner('Simulated maintenance action started. Check Outcome Verification.');
    await loadData();
  };

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-5 text-zinc-100">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#121215] border border-zinc-800 rounded-2xl p-5">
        <div>
          <h1 className="text-base font-bold text-white">Decisions &amp; human approval</h1>
          <p className="text-xs text-zinc-400 mt-0.5">Approve ranked compliant actions and run simulated execution</p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="px-3 py-1.5 rounded-lg bg-zinc-100 text-zinc-950 font-semibold">Recommendations</span>
          <Link to="/verifications" className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300">
            Outcome Verification →
          </Link>
        </div>
      </div>

      {banner && (
        <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-700/50 text-emerald-300 text-xs">
          {banner}
        </div>
      )}

      {loading ? (
        <div className="p-6 text-center text-xs text-zinc-400">Loading recommendations...</div>
      ) : recommendations.length === 0 ? (
        <div className="p-6 rounded-2xl bg-[#121215] border border-zinc-800 text-center text-xs text-zinc-400">
          No recommendations yet. Run a What-If simulation first.
        </div>
      ) : (
        <div className="space-y-3.5">
          {recommendations.map((rec) => (
            <div key={rec.id} className="bg-[#121215] border border-zinc-800 rounded-2xl p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs font-mono">
                    <span className="text-white font-bold">{rec.equipment?.equipmentId}</span>
                    <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 text-[10px]">{rec.status}</span>
                  </div>
                  <div className="text-sm font-semibold text-white mt-1">{rec.title}</div>
                </div>

                <div className="flex items-center gap-2">
                  {rec.status === 'PENDING_APPROVAL' && (
                    <>
                      <button
                        onClick={() => handleApprove(rec.id)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                      </button>
                      <button
                        onClick={() => handleReject(rec.id)}
                        className="px-3 py-1.5 rounded-lg bg-rose-600/80 hover:bg-rose-600 text-white text-xs font-medium flex items-center gap-1"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    </>
                  )}
                  {rec.status === 'APPROVED' && (
                    <button
                      onClick={() => handleExecute(rec.id)}
                      className="px-3.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold flex items-center gap-1.5"
                    >
                      <PlayCircle className="w-3.5 h-3.5" /> Execute Simulated Action
                    </button>
                  )}
                </div>
              </div>

              <div className="text-xs text-zinc-400 space-y-1 bg-[#09090b] p-3.5 rounded-xl border border-zinc-800/80">
                <div><span className="text-zinc-300">Rationale:</span> {rec.rationale}</div>
                <div><span className="text-zinc-300">Trade-offs:</span> {rec.tradeOffs}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
