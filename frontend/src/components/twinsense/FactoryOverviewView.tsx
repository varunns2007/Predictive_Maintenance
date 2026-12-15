import React, { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import {
  clearSimulatorFault,
  controlSimulatorApi,
  fetchDigitalTwins,
  fetchProductionAnalysis,
  fetchSimulatorStatus,
  injectSimulatorFault,
} from '../../services/api';
import {
  AlertTriangle,
  Pause,
  Play,
  RotateCcw,
  StepForward,
  Wrench,
} from 'lucide-react';

export const FactoryOverviewView: React.FC = () => {
  const [twins, setTwins] = useState<any[]>([]);
  const [simStatus, setSimStatus] = useState<any | null>(null);
  const [prodAnalysis, setProdAnalysis] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const loadAll = async () => {
    try {
      const [twinRes, statusRes] = await Promise.all([
        fetchDigitalTwins('manufacturing'),
        fetchSimulatorStatus(),
      ]);
      setTwins(twinRes.twins || []);
      setSimStatus(statusRes);

      try {
        const prod = await fetchProductionAnalysis(false);
        setProdAnalysis(prod);
      } catch {
        setProdAnalysis(null);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    const socket = io({ transports: ['websocket', 'polling'] });
    socket.on('twin:sync', () => loadAll());
    const timer = setInterval(loadAll, 5000);
    return () => {
      socket.disconnect();
      clearInterval(timer);
    };
  }, []);

  const handleSim = async (action: 'start' | 'pause' | 'reset' | 'step') => {
    setBusy(true);
    try {
      await controlSimulatorApi({ action });
      await loadAll();
    } finally {
      setBusy(false);
    }
  };

  const handleInject = async () => {
    setBusy(true);
    try {
      await injectSimulatorFault({
        equipmentId: 'ASM-001',
        faultType: 'BEARING_DEGRADATION',
        degradationRate: 0.14,
      });
      await controlSimulatorApi({ action: 'step' });
      await loadAll();
    } finally {
      setBusy(false);
    }
  };

  const handleRecover = async () => {
    setBusy(true);
    try {
      await clearSimulatorFault({ equipmentId: 'ASM-001' });
      await controlSimulatorApi({ action: 'step' });
      await loadAll();
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-center text-sm text-zinc-400">
        Loading factory command centre...
      </div>
    );
  }

  const summary = prodAnalysis?.summary;
  const nominal = summary?.nominalThroughputPerHour ?? 100;
  const actual = summary?.actualThroughputPerHour ?? (twins.length ? Math.min(...twins.map((t) => t.effectiveCapacityPerHour || 0)) : 0);
  const lossPct = nominal > 0 ? Math.max(0, Math.round(((nominal - actual) / nominal) * 100)) : 0;

  const totalMachines = twins.length || 3;
  const operatingMachines = twins.filter(
    (t) => !['BREAKDOWN', 'SHUTDOWN', 'MAINTENANCE'].includes((t.operatingStatus || '').toUpperCase())
  ).length;
  const criticalWarnings = twins.filter((t) =>
    ['WARNING', 'CRITICAL', 'BREAKDOWN'].includes((t.operatingStatus || '').toUpperCase())
  ).length;

  const rootCode =
    summary?.rootBottleneckEquipmentId ||
    twins.find((t) => t.isBottleneck)?.equipment?.equipmentId ||
    'ASM-001';

  const rootTwin = twins.find((t) => t.equipment?.equipmentId === rootCode);
  const bottleneckText =
    summary?.rootBottleneckReason ||
    (rootTwin && ['WARNING', 'CRITICAL', 'BREAKDOWN'].includes(rootTwin.operatingStatus)
      ? 'Bearing degradation is reducing assembly capacity and overall factory output.'
      : `${rootCode} is the structural capacity constraint (${rootTwin?.nominalCapacityPerHour ?? 100}/hr) on Line A.`);

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-5 text-zinc-100">
      {/* Main Factory Command Centre Card */}
      <div className="bg-[#121215] border border-zinc-800 rounded-2xl p-6 shadow-xl space-y-5">
        {/* Header & Minimal Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-white tracking-tight">Factory command centre</h1>
            <p className="text-xs text-zinc-400 mt-0.5">
              Live Line A conditions • Tick #{simStatus?.tick ?? 0} ({simStatus?.running ? 'Running' : 'Paused'})
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              disabled={busy}
              onClick={() => handleSim(simStatus?.running ? 'pause' : 'start')}
              className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-medium flex items-center gap-1 disabled:opacity-50"
            >
              {simStatus?.running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {simStatus?.running ? 'Pause' : 'Start'}
            </button>
            <button
              disabled={busy}
              onClick={() => handleSim('step')}
              className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-medium flex items-center gap-1 disabled:opacity-50"
            >
              <StepForward className="w-3.5 h-3.5" /> Step
            </button>
            <button
              disabled={busy}
              onClick={() => handleSim('reset')}
              className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-medium flex items-center gap-1 disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
            <button
              disabled={busy}
              onClick={handleInject}
              className="px-2.5 py-1.5 rounded-lg bg-amber-600/20 hover:bg-amber-600/30 border border-amber-500/40 text-amber-300 text-xs font-medium flex items-center gap-1 disabled:opacity-50"
            >
              <AlertTriangle className="w-3.5 h-3.5" /> Inject Fault
            </button>
            <button
              disabled={busy}
              onClick={handleRecover}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs font-medium flex items-center gap-1 disabled:opacity-50"
            >
              <Wrench className="w-3.5 h-3.5" /> PM Recovery
            </button>
          </div>
        </div>

        {/* 2x2 KPI Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="bg-[#09090b] border border-zinc-800/90 rounded-xl p-4">
            <div className="text-xs text-zinc-400">Production throughput</div>
            <div className="text-3xl font-bold text-white mt-2 font-mono">
              {Math.round(actual)}/hr
            </div>
            <div className="text-xs text-zinc-400 mt-1.5">
              Target: {Math.round(nominal)}/hr
            </div>
          </div>

          <div className="bg-[#09090b] border border-zinc-800/90 rounded-xl p-4">
            <div className="text-xs text-zinc-400">Production loss</div>
            <div
              className={`text-3xl font-bold mt-2 font-mono ${
                lossPct > 15 ? 'text-rose-400' : lossPct > 0 ? 'text-amber-400' : 'text-emerald-400'
              }`}
            >
              {lossPct}%
            </div>
          </div>

          <div className="bg-[#09090b] border border-zinc-800/90 rounded-xl p-4">
            <div className="text-xs text-zinc-400">Operating machines</div>
            <div className="text-3xl font-bold text-white mt-2 font-mono">
              {operatingMachines}/{totalMachines}
            </div>
          </div>

          <div className="bg-[#09090b] border border-zinc-800/90 rounded-xl p-4">
            <div className="text-xs text-zinc-400">Critical warnings</div>
            <div
              className={`text-3xl font-bold mt-2 font-mono ${
                criticalWarnings > 0 ? 'text-orange-400' : 'text-emerald-400'
              }`}
            >
              {criticalWarnings}
            </div>
          </div>
        </div>

        {/* Divider */}
        <div className="border-t border-zinc-800" />

        {/* Machine Health Bars */}
        <div className="space-y-4">
          {twins.map((twin) => {
            const code = twin.equipment?.equipmentId || 'MACHINE';
            const health = Math.round(twin.healthScore ?? 100);
            const status = (twin.operatingStatus || 'NORMAL').toUpperCase();
            const isDegrading = ['WARNING', 'CRITICAL', 'BREAKDOWN'].includes(status) || health < 75;
            const isMaint = status === 'MAINTENANCE';
            const label = isMaint
              ? 'Maintenance'
              : isDegrading
              ? 'Degrading'
              : 'Healthy';

            const barColor = isMaint
              ? 'bg-sky-500'
              : isDegrading
              ? 'bg-red-500'
              : 'bg-emerald-500';

            return (
              <div key={twin.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-white tracking-wide">{code}</span>
                  <span className="text-zinc-300 font-medium">
                    {label} · {health}% health
                  </span>
                </div>
                <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                    style={{ width: `${Math.max(4, Math.min(100, health))}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Divider */}
        <div className="border-t border-zinc-800" />

        {/* Root Bottleneck Callout */}
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed">
            <div className="font-bold text-white">Root bottleneck: {rootCode}</div>
            <div className="text-zinc-400 mt-0.5">{bottleneckText}</div>
          </div>
        </div>
      </div>
    </div>
  );
};
