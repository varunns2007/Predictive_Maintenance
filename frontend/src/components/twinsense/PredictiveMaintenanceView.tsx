import React, { useEffect, useState } from 'react';
import {
  fetchEquipmentRegistry,
  fetchMlModels,
  fetchPredictionHistory,
  runMlPrediction,
} from '../../services/api';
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
import { AlertCircle, BrainCircuit, Cpu, Sparkles } from 'lucide-react';

export const PredictiveMaintenanceView: React.FC = () => {
  const [equipments, setEquipments] = useState<any[]>([]);
  const [selectedEq, setSelectedEq] = useState<string>('ASM-001');
  const [models, setModels] = useState<any[]>([]);
  const [analysis, setAnalysis] = useState<any | null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [running, setRunning] = useState(false);
  const [serviceError, setServiceError] = useState<string | null>(null);

  const loadMeta = async (eqId: string) => {
    try {
      const [reg, mods, hist] = await Promise.all([
        fetchEquipmentRegistry(),
        fetchMlModels(),
        fetchPredictionHistory(eqId),
      ]);
      setEquipments(reg || []);
      setModels(mods || []);
      setHistory(hist || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadMeta(selectedEq);
  }, [selectedEq]);

  const handleRunInference = async () => {
    setRunning(true);
    setServiceError(null);
    try {
      const res = await runMlPrediction(selectedEq);
      setAnalysis(res);
      await loadMeta(selectedEq);
    } catch (err: any) {
      setAnalysis(null);
      setServiceError(err?.response?.data?.reason || err?.message || 'Python FastAPI ML service unavailable (:8000)');
    } finally {
      setRunning(false);
    }
  };

  const shapData = analysis?.classification?.shapContributions || [];
  const deviations = analysis?.anomaly?.featureDeviations || [];
  const bearing = analysis?.classification?.bearingDiagnostics;

  return (
    <div className="p-6 space-y-6 bg-[#FFF9EB] min-h-screen text-[#2B0509]">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#FFFDF7] p-5 rounded-2xl border border-[#9FB2AC]/40 shadow-sm">
        <div>
          <h1 className="text-xl font-black text-[#5D0D18] flex items-center gap-2">
            <BrainCircuit className="w-5 h-5" /> Explainable Predictive Maintenance &amp; Anomaly Detection
          </h1>
          <p className="text-xs text-[#5D0D18]/70 font-semibold mt-0.5">
            Isolation Forest anomaly detection + calibrated Random Forest (AI4I-2020 &amp; bearing vibration) + SHAP TreeExplainer
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedEq}
            onChange={(e) => {
              setSelectedEq(e.target.value);
              setAnalysis(null);
              setServiceError(null);
            }}
            className="px-3 py-2 rounded-xl bg-[#FFF9EB] border border-[#5D0D18]/40 text-xs font-bold text-[#5D0D18]"
          >
            {equipments.map((eq) => (
              <option key={eq.equipmentId} value={eq.equipmentId}>
                {eq.equipmentId} ({eq.type})
              </option>
            ))}
          </select>

          <button
            onClick={handleRunInference}
            disabled={running}
            className="px-4 py-2 rounded-xl bg-[#5D0D18] text-[#FFF9EB] text-xs font-black flex items-center gap-1.5 disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" /> {running ? 'Running ML...' : 'Run ML Inference'}
          </button>
        </div>
      </div>

      {serviceError && (
        <div className="p-4 rounded-2xl bg-amber-100 border border-amber-400 text-amber-950 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>UNAVAILABLE: {serviceError}</span>
        </div>
      )}

      {analysis && analysis.status === 'UNAVAILABLE' && (
        <div className="p-5 rounded-2xl bg-slate-100 border border-slate-300 text-slate-800 space-y-1">
          <div className="font-mono font-black text-xs uppercase">Status: UNAVAILABLE (sourceType: {analysis.sourceType})</div>
          <div className="text-sm font-bold">{analysis.reason}</div>
          <p className="text-xs opacity-80">
            TwinSense enforces strict equipment-type compatibility and does not fabricate ML predictions for unsupported equipment classes.
          </p>
        </div>
      )}

      {analysis && analysis.status === 'AVAILABLE' && (
        <div className="space-y-6">
          {/* Top ML Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-[#FFFDF7] p-4 rounded-2xl border border-[#9FB2AC]/40">
              <div className="text-[10px] font-mono uppercase text-[#5D0D18]/70">Source &amp; Model</div>
              <div className="text-sm font-black font-mono text-emerald-700 mt-1">{analysis.sourceType}</div>
              <div className="text-xs font-mono mt-0.5">
                {analysis.classification?.modelName} v{analysis.classification?.modelVersion}
              </div>
            </div>
            <div className="bg-[#FFFDF7] p-4 rounded-2xl border border-[#9FB2AC]/40">
              <div className="text-[10px] font-mono uppercase text-[#5D0D18]/70">Isolation Forest Anomaly</div>
              <div className={`text-xl font-black font-mono mt-1 ${analysis.anomaly?.isAnomaly ? 'text-red-600' : 'text-emerald-700'}`}>
                {analysis.anomaly?.isAnomaly ? 'ANOMALY DETECTED' : 'NORMAL'}
              </div>
              <div className="text-xs font-mono">Score: {analysis.anomaly?.anomalyScore}</div>
            </div>
            <div className="bg-[#FFFDF7] p-4 rounded-2xl border border-[#9FB2AC]/40">
              <div className="text-[10px] font-mono uppercase text-[#5D0D18]/70">Calibrated Failure Probability</div>
              <div className="text-xl font-black font-mono text-[#5D0D18] mt-1">
                {(analysis.classification?.failureProbability * 100).toFixed(1)}%
              </div>
              <div className="text-xs font-mono">Candidate: {analysis.classification?.topFaultCandidate}</div>
            </div>
            <div className="bg-[#FFFDF7] p-4 rounded-2xl border border-[#9FB2AC]/40">
              <div className="text-[10px] font-mono uppercase text-[#5D0D18]/70">10-Tick Horizon Uncertainty</div>
              <div className="text-xl font-black font-mono text-[#5D0D18] mt-1">
                {(analysis.horizon?.imminentDegradationProbability * 100).toFixed(1)}%
              </div>
              <div className="text-[11px] text-[#5D0D18]/70 mt-0.5">{analysis.horizon?.horizonSummary}</div>
            </div>
          </div>

          {/* SHAP + Statistical Deviations */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-[#FFFDF7] p-5 rounded-2xl border border-[#9FB2AC]/40">
              <h2 className="text-xs font-black uppercase tracking-wider text-[#5D0D18] mb-3">
                SHAP Feature Contributions (Random Forest)
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={shapData} layout="vertical" margin={{ left: 30, right: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis type="number" tick={{ fontSize: 10 }} />
                    <YAxis dataKey="feature" type="category" tick={{ fontSize: 10 }} width={100} />
                    <Tooltip />
                    <Bar dataKey="shapValue">
                      {shapData.map((entry: any, i: number) => (
                        <Cell key={i} fill={entry.shapValue >= 0 ? '#dc2626' : '#16a34a'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-[#FFFDF7] p-5 rounded-2xl border border-[#9FB2AC]/40 space-y-3">
              <h2 className="text-xs font-black uppercase tracking-wider text-[#5D0D18]">
                Isolation Forest Statistical Z-Score Deviations
              </h2>
              <div className="space-y-2">
                {deviations.map((d: any) => (
                  <div key={d.feature} className="p-2.5 rounded-xl bg-[#FFF9EB] border border-[#9FB2AC]/30 flex items-center justify-between text-xs font-mono">
                    <div>
                      <span className="font-black text-[#5D0D18]">{d.feature}</span>
                      <span className="ml-2 opacity-70">val={d.value} (base={d.baselineMean})</span>
                    </div>
                    <span className={`font-black ${Math.abs(d.zScore) >= 2 ? 'text-red-600' : 'text-emerald-700'}`}>
                      z = {d.zScore > 0 ? `+${d.zScore}` : d.zScore}
                    </span>
                  </div>
                ))}
              </div>
              {bearing && bearing.status === 'AVAILABLE' && (
                <div className="p-3 rounded-xl bg-[#5D0D18]/5 border border-[#5D0D18]/20 text-xs">
                  <div className="font-black text-[#5D0D18]">Bearing Vibration Diagnostics ({bearing.modelName})</div>
                  <div className="font-mono mt-1">Predicted Class: <strong>{bearing.predictedBearingClass}</strong></div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Registered Models & Metrics */}
      <div className="bg-[#FFFDF7] p-5 rounded-2xl border border-[#9FB2AC]/40 space-y-3">
        <h2 className="text-xs font-black uppercase tracking-wider text-[#5D0D18] flex items-center gap-2">
          <Cpu className="w-4 h-4" /> Validated Model Artifacts &amp; Held-Out Metrics
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {models.map((m) => (
            <div key={m.id} className="p-3 rounded-xl bg-[#FFF9EB] border border-[#9FB2AC]/40 text-xs space-y-1">
              <div className="font-mono font-black text-[#5D0D18]">{m.modelName} v{m.version}</div>
              <div className="text-[10px] opacity-75">{m.datasetName}</div>
              <div className="text-[11px] font-mono">
                F1: {m.metrics?.f1_score ?? m.metrics?.f1_weighted} • FAR: {m.metrics?.false_alarm_rate}
              </div>
              <div className="text-[10px] opacity-80">Types: {(m.supportedEquipmentTypes || []).join(', ')}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Stored Prediction History */}
      {history.length > 0 && (
        <div className="bg-[#FFFDF7] p-5 rounded-2xl border border-[#9FB2AC]/40 space-y-2">
          <h2 className="text-xs font-black uppercase tracking-wider text-[#5D0D18]">Recent Persisted Predictions ({selectedEq})</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-[#9FB2AC]/40 font-mono text-[10px] uppercase">
                  <th className="py-2">Time</th>
                  <th>Source</th>
                  <th>Model</th>
                  <th>Anomaly</th>
                  <th>Failure Prob</th>
                  <th>Summary</th>
                </tr>
              </thead>
              <tbody>
                {history.slice(0, 8).map((h) => (
                  <tr key={h.id} className="border-b border-[#9FB2AC]/20">
                    <td className="py-2 font-mono">{new Date(h.timestamp).toLocaleTimeString()}</td>
                    <td className="font-mono font-bold">{h.sourceType}</td>
                    <td className="font-mono">{h.modelVersion}</td>
                    <td className="font-mono">{h.isAnomaly ? 'YES' : 'NO'} ({h.anomalyScore ?? 'N/A'})</td>
                    <td className="font-mono">{h.failureProbability !== null ? `${(h.failureProbability * 100).toFixed(1)}%` : 'UNAVAILABLE'}</td>
                    <td className="max-w-xs truncate">{h.explainabilitySummary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
