import React, { useEffect, useState } from 'react';
import {
  fetchDigitalTwins,
  fetchSimulations,
  runWhatIfSimulationApi,
} from '../../services/api';
import { FactoryTwin3D, TwinStationProps } from '../twin/FactoryTwin3D';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CheckCircle2, FlaskConical, Play, XCircle } from 'lucide-react';

export const WhatIfLabView: React.FC = () => {
  const [twins, setTwins] = useState<any[]>([]);
  const [targetId, setTargetId] = useState('ASM-001');
  const [horizonHours, setHorizonHours] = useState(8);
  const [replications, setReplications] = useState(5);
  const [seed, setSeed] = useState(20260401);
  const [weights, setWeights] = useState({
    production: 40,
    riskReduction: 25,
    costEfficiency: 20,
    downtimeReduction: 15,
  });
  const [result, setResult] = useState<any | null>(null);
  const [previewScenarioKey, setPreviewScenarioKey] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([fetchDigitalTwins('manufacturing'), fetchSimulations()])
      .then(([tRes, runs]) => {
        setTwins(tRes.twins || []);
        if (runs && runs.length > 0) {
          const latest = runs[0];
          setResult({
            simulationRun: latest,
            scenarios: latest.scenarios || [],
            recommendation: latest.recommendations?.[0] || null,
          });
        }
      })
      .catch(console.error);
  }, []);

  const handleRunSimulation = async () => {
    setRunning(true);
    setError(null);
    try {
      const res = await runWhatIfSimulationApi({
        targetEquipmentId: targetId,
        horizonHours,
        replications,
        seed,
        weights: {
          production: weights.production / 100,
          riskReduction: weights.riskReduction / 100,
          costEfficiency: weights.costEfficiency / 100,
          downtimeReduction: weights.downtimeReduction / 100,
        },
      });
      setResult(res);
      setPreviewScenarioKey(res.recommendation?.actionType || null);
    } catch (err: any) {
      setError(err?.response?.data?.reason || err?.response?.data?.error || err?.message || 'Simulation service unavailable');
    } finally {
      setRunning(false);
    }
  };

  const scenarios = result?.scenarios || [];
  const chartData = scenarios
    .filter((s: any) => s.replications > 0)
    .map((s: any) => ({
      name: s.scenarioKey.replace('_', ' '),
      throughputMean: s.throughputMean,
      costUsd: s.estimatedCostUsd,
      score: s.compositeScore,
    }));

  const selectedPreview = scenarios.find((s: any) => s.scenarioKey === previewScenarioKey);
  let previewStations: TwinStationProps[] = twins.map((t) => ({
    equipmentId: t.equipment?.equipmentId,
    name: t.equipment?.name,
    operatingStatus: t.operatingStatus,
    healthScore: t.healthScore,
    effectiveCapacityPerHour: t.effectiveCapacityPerHour,
    nominalCapacityPerHour: t.nominalCapacityPerHour,
    queueSize: t.queueSize,
    isBottleneck: Boolean(t.isBottleneck),
  }));

  if (selectedPreview) {
    let simStates = selectedPreview.simulatedTwinStates;
    if (!simStates && selectedPreview.assumptionsJson) {
      try {
        simStates = JSON.parse(selectedPreview.assumptionsJson).simulatedTwinStates;
      } catch { /* ignore */ }
    }
    if (Array.isArray(simStates) && simStates.length > 0) {
      previewStations = previewStations.map((st) => {
        const m = simStates.find((x: any) => x.equipmentId === st.equipmentId);
        return m
          ? {
              ...st,
              operatingStatus: m.operatingStatus,
              effectiveCapacityPerHour: m.effectiveCapacityPerHour,
              isBottleneck: Boolean(m.isBottleneck),
              queueSize: m.simulatedQueue ?? st.queueSize,
            }
          : st;
      });
    }
  }

  return (
    <div className="p-6 space-y-6 bg-[#FFF9EB] min-h-screen text-[#2B0509]">
      <div className="bg-[#FFFDF7] p-5 rounded-2xl border border-[#9FB2AC]/40 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-black text-[#5D0D18] flex items-center gap-2">
              <FlaskConical className="w-5 h-5" /> What-If Simulation Laboratory (SimPy DES)
            </h1>
            <p className="text-xs text-[#5D0D18]/70 font-semibold mt-0.5">
              Initialized from immutable versioned snapshot • Evaluates 7 alternatives across seeded replications with mandatory compliance gates
            </p>
          </div>
          <button
            onClick={handleRunSimulation}
            disabled={running}
            className="px-5 py-2.5 rounded-xl bg-[#5D0D18] text-[#FFF9EB] text-xs font-black flex items-center gap-2 disabled:opacity-50"
          >
            <Play className="w-4 h-4" /> {running ? 'Simulating Replications...' : 'Run SimPy What-If Simulation'}
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3 text-xs">
          <div>
            <label className="text-[10px] font-bold uppercase text-[#5D0D18]/70 block">Target Machine</label>
            <select
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
              className="w-full mt-1 px-2.5 py-1.5 rounded-lg bg-[#FFF9EB] border border-[#9FB2AC]"
            >
              <option value="ASM-001">ASM-001</option>
              <option value="CNC-001">CNC-001</option>
              <option value="PKG-001">PKG-001</option>
            </select>
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase text-[#5D0D18]/70 block">Horizon (hrs)</label>
            <input
              type="number"
              min={1}
              max={72}
              value={horizonHours}
              onChange={(e) => setHorizonHours(Number(e.target.value))}
              className="w-full mt-1 px-2.5 py-1.5 rounded-lg bg-[#FFF9EB] border border-[#9FB2AC] font-mono"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase text-[#5D0D18]/70 block">Replications</label>
            <input
              type="number"
              min={1}
              max={20}
              value={replications}
              onChange={(e) => setReplications(Number(e.target.value))}
              className="w-full mt-1 px-2.5 py-1.5 rounded-lg bg-[#FFF9EB] border border-[#9FB2AC] font-mono"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase text-[#5D0D18]/70 block">PRNG Seed</label>
            <input
              type="number"
              value={seed}
              onChange={(e) => setSeed(Number(e.target.value))}
              className="w-full mt-1 px-2.5 py-1.5 rounded-lg bg-[#FFF9EB] border border-[#9FB2AC] font-mono"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase text-[#5D0D18]/70 block">Prod Wt (%)</label>
            <input
              type="number"
              value={weights.production}
              onChange={(e) => setWeights({ ...weights, production: Number(e.target.value) })}
              className="w-full mt-1 px-2.5 py-1.5 rounded-lg bg-[#FFF9EB] border border-[#9FB2AC] font-mono"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase text-[#5D0D18]/70 block">Risk Wt (%)</label>
            <input
              type="number"
              value={weights.riskReduction}
              onChange={(e) => setWeights({ ...weights, riskReduction: Number(e.target.value) })}
              className="w-full mt-1 px-2.5 py-1.5 rounded-lg bg-[#FFF9EB] border border-[#9FB2AC] font-mono"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase text-[#5D0D18]/70 block">Cost Wt (%)</label>
            <input
              type="number"
              value={weights.costEfficiency}
              onChange={(e) => setWeights({ ...weights, costEfficiency: Number(e.target.value) })}
              className="w-full mt-1 px-2.5 py-1.5 rounded-lg bg-[#FFF9EB] border border-[#9FB2AC] font-mono"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase text-[#5D0D18]/70 block">Down Wt (%)</label>
            <input
              type="number"
              value={weights.downtimeReduction}
              onChange={(e) => setWeights({ ...weights, downtimeReduction: Number(e.target.value) })}
              className="w-full mt-1 px-2.5 py-1.5 rounded-lg bg-[#FFF9EB] border border-[#9FB2AC] font-mono"
            />
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-amber-100 border border-amber-400 text-amber-950 text-xs font-bold">
          UNAVAILABLE: {error}
        </div>
      )}

      {scenarios.length > 0 && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-[#FFFDF7] p-5 rounded-2xl border border-[#9FB2AC]/40">
              <h2 className="text-xs font-black uppercase text-[#5D0D18] mb-3">
                Simulated Mean Throughput (u/hr) &amp; Composite Score
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" tick={{ fontSize: 9 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="throughputMean" name="Throughput (u/hr)" fill="#5D0D18" />
                    <Bar dataKey="score" name="Optimizer Score" fill="#0d9488" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-[#FFFDF7] p-5 rounded-2xl border border-[#9FB2AC]/40 space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-black uppercase text-[#5D0D18]">Isolated Simulated 3D State Preview</h2>
                <select
                  value={previewScenarioKey || ''}
                  onChange={(e) => setPreviewScenarioKey(e.target.value || null)}
                  className="px-2.5 py-1 rounded-lg bg-[#FFF9EB] border border-[#9FB2AC] text-xs font-bold"
                >
                  <option value="">Select scenario to preview...</option>
                  {scenarios.map((s: any) => (
                    <option key={s.id} value={s.scenarioKey}>{s.scenarioLabel}</option>
                  ))}
                </select>
              </div>
              <div className="h-[250px] overflow-hidden rounded-xl">
                <FactoryTwin3D
                  stations={previewStations}
                  selectedId={targetId}
                  onSelectStation={setTargetId}
                  isSimulationPreview={Boolean(selectedPreview)}
                  previewLabel={selectedPreview?.scenarioLabel}
                />
              </div>
            </div>
          </div>

          <div className="bg-[#FFFDF7] p-5 rounded-2xl border border-[#9FB2AC]/40 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-[#9FB2AC]/40 font-mono text-[10px] uppercase text-[#5D0D18]">
                  <th className="py-2">Scenario</th>
                  <th>Compliance Gate</th>
                  <th>Rank / Score</th>
                  <th>Throughput (Min–Mean–Max)</th>
                  <th>Downtime (Mean–Max)</th>
                  <th>Est. Cost (Min–Max)</th>
                  <th>Risk After</th>
                  <th>Rationale / Rejection</th>
                </tr>
              </thead>
              <tbody>
                {scenarios.map((s: any) => (
                  <tr
                    key={s.id}
                    onClick={() => setPreviewScenarioKey(s.scenarioKey)}
                    className={`border-b border-[#9FB2AC]/20 cursor-pointer hover:bg-[#FFF9EB] ${
                      s.isRecommended ? 'bg-emerald-50/70' : ''
                    }`}
                  >
                    <td className="py-2.5 font-bold text-[#5D0D18]">{s.scenarioLabel}</td>
                    <td>
                      {s.isCompliant ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono text-[10px] font-bold">
                          <CheckCircle2 className="w-3 h-3" /> COMPLIANT
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-100 text-red-800 font-mono text-[10px] font-bold">
                          <XCircle className="w-3 h-3" /> REJECTED
                        </span>
                      )}
                    </td>
                    <td className="font-mono font-bold">
                      {s.rank ? `#${s.rank} (${s.compositeScore})` : 'Disqualified'}
                    </td>
                    <td className="font-mono">{s.throughputMin}–<strong>{s.throughputMean}</strong>–{s.throughputMax} u/hr</td>
                    <td className="font-mono">{s.downtimeHoursMean}h (max {s.downtimeHoursMax}h)</td>
                    <td className="font-mono">${s.costMinUsd}–<strong>${s.estimatedCostUsd}</strong>–${s.costMaxUsd}</td>
                    <td className="font-mono">{s.machineRiskAfter}</td>
                    <td className="max-w-xs text-[11px]">{s.isCompliant ? s.explanation : s.rejectionReason}</td>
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
