import React, { useEffect, useState } from 'react';
import { fetchEquipmentRegistry, runMlPrediction } from '../../services/api';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, Sparkles } from 'lucide-react';

export const PredictiveMaintenanceView: React.FC = () => {
  const [equipments, setEquipments] = useState<any[]>([]);
  const [selectedEq, setSelectedEq] = useState<string>('ASM-001');
  const [analysis, setAnalysis] = useState<any | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchEquipmentRegistry().then((reg) => setEquipments(reg || [])).catch(console.error);
  }, []);

  const handleRun = async () => {
    setRunning(true);
    setError(null);
    try {
      const res = await runMlPrediction(selectedEq);
      setAnalysis(res);
    } catch (err: any) {
      setAnalysis(null);
      setError(err?.response?.data?.reason || err?.message || 'Intelligence service unavailable');
    } finally {
      setRunning(false);
    }
  };

  const shapData = analysis?.classification?.shapContributions || [];
  const deviations = analysis?.anomaly?.featureDeviations || [];

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-5 text-zinc-100">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#121215] border border-zinc-800 rounded-2xl p-5">
        <div>
          <h1 className="text-base font-bold text-white">Predictive maintenance (ML + SHAP)</h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Isolation Forest anomaly detection &amp; calibrated Random Forest failure prediction
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedEq}
            onChange={(e) => {
              setSelectedEq(e.target.value);
              setAnalysis(null);
              setError(null);
            }}
            className="px-3 py-1.5 rounded-lg bg-[#09090b] border border-zinc-800 text-xs text-zinc-200"
          >
            {equipments.map((eq) => (
              <option key={eq.equipmentId} value={eq.equipmentId}>
                {eq.equipmentId} ({eq.type})
              </option>
            ))}
          </select>

          <button
            onClick={handleRun}
            disabled={running}
            className="px-3.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" /> {running ? 'Running...' : 'Run ML Inference'}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-amber-950/40 border border-amber-700/50 text-amber-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>UNAVAILABLE: {error}</span>
        </div>
      )}

      {analysis?.status === 'UNAVAILABLE' && (
        <div className="p-5 rounded-2xl bg-[#121215] border border-zinc-800 text-xs space-y-1">
          <div className="font-mono font-bold text-amber-400">MODEL UNAVAILABLE</div>
          <div className="text-zinc-300">{analysis.reason}</div>
        </div>
      )}

      {analysis?.status === 'AVAILABLE' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-[#121215] border border-zinc-800 rounded-2xl p-4">
              <div className="text-xs text-zinc-400">Anomaly detection</div>
              <div className={`text-xl font-bold font-mono mt-1.5 ${analysis.anomaly?.isAnomaly ? 'text-rose-400' : 'text-emerald-400'}`}>
                {analysis.anomaly?.isAnomaly ? 'ANOMALY' : 'NORMAL'}
              </div>
              <div className="text-xs text-zinc-500 mt-1 font-mono">Score: {analysis.anomaly?.anomalyScore}</div>
            </div>

            <div className="bg-[#121215] border border-zinc-800 rounded-2xl p-4">
              <div className="text-xs text-zinc-400">Failure probability</div>
              <div className="text-xl font-bold font-mono text-white mt-1.5">
                {(analysis.classification?.failureProbability * 100).toFixed(1)}%
              </div>
              <div className="text-xs text-zinc-500 mt-1 font-mono">
                Fault: {analysis.classification?.topFaultCandidate}
              </div>
            </div>

            <div className="bg-[#121215] border border-zinc-800 rounded-2xl p-4">
              <div className="text-xs text-zinc-400">10-tick horizon (±8%)</div>
              <div className="text-xl font-bold font-mono text-white mt-1.5">
                {(analysis.horizon?.imminentDegradationProbability * 100).toFixed(1)}%
              </div>
              <div className="text-xs text-zinc-500 mt-1">
                {analysis.classification?.bearingDiagnostics?.status === 'AVAILABLE'
                  ? `Bearing: ${analysis.classification.bearingDiagnostics.predictedBearingClass}`
                  : 'MODEL_DERIVED'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-[#121215] border border-zinc-800 rounded-2xl p-5">
              <h2 className="text-xs font-semibold text-zinc-300 mb-3">SHAP feature contributions</h2>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={shapData} layout="vertical" margin={{ left: 25, right: 15 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                    <XAxis type="number" tick={{ fontSize: 10, fill: '#a1a1aa' }} />
                    <YAxis dataKey="feature" type="category" tick={{ fontSize: 10, fill: '#e4e4e7' }} width={95} />
                    <Tooltip contentStyle={{ backgroundColor: '#09090b', borderColor: '#27272a', fontSize: 11 }} />
                    <Bar dataKey="shapValue">
                      {shapData.map((entry: any, i: number) => (
                        <Cell key={i} fill={entry.shapValue >= 0 ? '#f87171' : '#34d399'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-[#121215] border border-zinc-800 rounded-2xl p-5 space-y-2.5">
              <h2 className="text-xs font-semibold text-zinc-300">Sensor baseline deviations (Z-score)</h2>
              {deviations.map((d: any) => (
                <div key={d.feature} className="flex items-center justify-between text-xs font-mono py-1.5 border-b border-zinc-800/70 last:border-0">
                  <span className="text-zinc-300">{d.feature} <span className="text-zinc-500">({d.value})</span></span>
                  <span className={Math.abs(d.zScore) >= 2 ? 'text-orange-400 font-semibold' : 'text-emerald-400'}>
                    {d.zScore > 0 ? `+${d.zScore}` : d.zScore}σ
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
