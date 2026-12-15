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
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CheckCircle2, Play, XCircle } from 'lucide-react';

export const WhatIfLabView: React.FC = () => {
  const [twins, setTwins] = useState<any[]>([]);
  const [targetId, setTargetId] = useState('ASM-001');
  const [horizonHours, setHorizonHours] = useState(8);
  const [replications, setReplications] = useState(5);
  const [seed, setSeed] = useState(20260401);
  const [result, setResult] = useState<any | null>(null);
  const [previewScenarioKey, setPreviewScenarioKey] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([fetchDigitalTwins('manufacturing'), fetchSimulations()])
      .then(([tRes, runs]) => {
        setTwins(tRes.twins || []);
        if (runs && runs.length > 0) {
          setResult({
            simulationRun: runs[0],
            scenarios: runs[0].scenarios || [],
            recommendation: runs[0].recommendations?.[0] || null,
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
      });
      setResult(res);
      setPreviewScenarioKey(res.recommendation?.actionType || null);
    } catch (err: any) {
      setError(err?.response?.data?.reason || err?.response?.data?.error || err?.message || 'Simulation unavailable');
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
    <div className="p-6 max-w-6xl mx-auto space-y-5 text-zinc-100">
      <div className="bg-[#121215] border border-zinc-800 rounded-2xl p-5 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-3 text-xs">
          <div>
            <label className="text-zinc-400 block mb-1">Target</label>
            <select
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-[#09090b] border border-zinc-800 text-zinc-200"
            >
              <option value="ASM-001">ASM-001</option>
              <option value="CNC-001">CNC-001</option>
              <option value="PKG-001">PKG-001</option>
            </select>
          </div>
          <div>
            <label className="text-zinc-400 block mb-1">Horizon (hrs)</label>
            <input
              type="number"
              min={1}
              max={72}
              value={horizonHours}
              onChange={(e) => setHorizonHours(Number(e.target.value))}
              className="w-20 px-2.5 py-1.5 rounded-lg bg-[#09090b] border border-zinc-800 font-mono text-zinc-200"
            />
          </div>
          <div>
            <label className="text-zinc-400 block mb-1">Replications</label>
            <input
              type="number"
              min={1}
              max={10}
              value={replications}
              onChange={(e) => setReplications(Number(e.target.value))}
              className="w-20 px-2.5 py-1.5 rounded-lg bg-[#09090b] border border-zinc-800 font-mono text-zinc-200"
            />
          </div>
          <div>
            <label className="text-zinc-400 block mb-1">Seed</label>
            <input
              type="number"
              value={seed}
              onChange={(e) => setSeed(Number(e.target.value))}
              className="w-28 px-2.5 py-1.5 rounded-lg bg-[#09090b] border border-zinc-800 font-mono text-zinc-200"
            />
          </div>
        </div>

        <button
          onClick={handleRunSimulation}
          disabled={running}
          className="px-4 py-2 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
        >
          <Play className="w-3.5 h-3.5" /> {running ? 'Simulating...' : 'Run SimPy What-If'}
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-amber-950/40 border border-amber-700/50 text-amber-300 text-xs">
          UNAVAILABLE: {error}
        </div>
      )}

      {scenarios.length > 0 && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-[#121215] border border-zinc-800 rounded-2xl p-5">
              <h2 className="text-xs font-semibold text-zinc-300 mb-3">Simulated throughput (u/hr) &amp; score</h2>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                    <XAxis dataKey="name" tick={{ fontSize: 9, fill: '#a1a1aa' }} />
                    <YAxis tick={{ fontSize: 10, fill: '#a1a1aa' }} />
                    <Tooltip contentStyle={{ backgroundColor: '#09090b', borderColor: '#27272a', fontSize: 11 }} />
                    <Bar dataKey="throughputMean" name="Throughput" fill="#e4e4e7" />
                    <Bar dataKey="score" name="Score" fill="#34d399" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-[#121215] border border-zinc-800 rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-zinc-300">Simulated 3D preview (click row to switch)</span>
              </div>
              <div className="h-[225px] overflow-hidden rounded-xl">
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

          <div className="bg-[#121215] border border-zinc-800 rounded-2xl p-5 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-zinc-800 text-zinc-500 font-mono text-[11px]">
                  <th className="py-2">Scenario</th>
                  <th>Compliance</th>
                  <th>Rank</th>
                  <th>Throughput (Min–Mean–Max)</th>
                  <th>Downtime</th>
                  <th>Est. Cost</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {scenarios.map((s: any) => (
                  <tr
                    key={s.id}
                    onClick={() => setPreviewScenarioKey(s.scenarioKey)}
                    className={`border-b border-zinc-800/60 cursor-pointer hover:bg-zinc-900/60 ${
                      s.isRecommended ? 'bg-emerald-950/20' : ''
                    }`}
                  >
                    <td className="py-2.5 font-medium text-white">{s.scenarioLabel}</td>
                    <td>
                      {s.isCompliant ? (
                        <span className="inline-flex items-center gap-1 text-emerald-400 font-mono text-[11px]">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Compliant
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-400 font-mono text-[11px]">
                          <XCircle className="w-3.5 h-3.5" /> Rejected
                        </span>
                      )}
                    </td>
                    <td className="font-mono text-zinc-300">{s.rank ? `#${s.rank} (${s.compositeScore})` : '-'}</td>
                    <td className="font-mono text-zinc-300">{s.throughputMin}–{s.throughputMean}–{s.throughputMax} u/hr</td>
                    <td className="font-mono text-zinc-400">{s.downtimeHoursMean}h</td>
                    <td className="font-mono text-zinc-300">${s.estimatedCostUsd}</td>
                    <td className="max-w-xs truncate text-zinc-400">{s.isCompliant ? s.explanation : s.rejectionReason}</td>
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
