import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { io } from 'socket.io-client';
import {
  clearSimulatorFault,
  controlSimulatorApi,
  fetchDigitalTwins,
  fetchMlHealth,
  fetchProductionAnalysis,
  fetchRecommendations,
  fetchSimulatorStatus,
  injectSimulatorFault,
} from '../../services/api';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Cpu,
  Factory,
  Gauge,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  StepForward,
  Wrench,
} from 'lucide-react';

export const FactoryOverviewView: React.FC = () => {
  const [twins, setTwins] = useState<any[]>([]);
  const [craneTwin, setCraneTwin] = useState<any | null>(null);
  const [simStatus, setSimStatus] = useState<any | null>(null);
  const [prodAnalysis, setProdAnalysis] = useState<any | null>(null);
  const [prodUnavailableReason, setProdUnavailableReason] = useState<string | null>(null);
  const [mlHealth, setMlHealth] = useState<any | null>(null);
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAll = async () => {
    try {
      setError(null);
      const [twinRes, statusRes, healthRes, recsRes] = await Promise.all([
        fetchDigitalTwins(),
        fetchSimulatorStatus(),
        fetchMlHealth(),
        fetchRecommendations(),
      ]);
      const allTwins = twinRes.twins || [];
      setTwins(allTwins.filter((t: any) => t.environment === 'manufacturing'));
      setCraneTwin(allTwins.find((t: any) => t.environment === 'heavy-equipment') || null);
      setSimStatus(statusRes);
      setMlHealth(healthRes);
      setRecommendations(recsRes || []);

      try {
        const prod = await fetchProductionAnalysis(false);
        setProdAnalysis(prod);
        setProdUnavailableReason(null);
      } catch (pErr: any) {
        setProdAnalysis(null);
        setProdUnavailableReason(pErr?.response?.data?.reason || 'Python NetworkX service offline');
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to connect to TwinSense backend');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    const socket = io('http://localhost:5000', { transports: ['websocket', 'polling'] });
    socket.on('twin:sync', () => {
      loadAll();
    });
    const timer = setInterval(loadAll, 6000);
    return () => {
      socket.disconnect();
      clearInterval(timer);
    };
  }, []);

  const handleSimControl = async (action: 'start' | 'pause' | 'reset' | 'step') => {
    setBusyAction(true);
    try {
      await controlSimulatorApi({ action });
      await loadAll();
    } finally {
      setBusyAction(false);
    }
  };

  const handleInjectAssemblyDegradation = async () => {
    setBusyAction(true);
    try {
      await injectSimulatorFault({
        equipmentId: 'ASM-001',
        faultType: 'BEARING_DEGRADATION',
        degradationRate: 0.14,
      });
      await controlSimulatorApi({ action: 'step' });
      await loadAll();
    } finally {
      setBusyAction(false);
    }
  };

  const handleRecoverAssembly = async () => {
    setBusyAction(true);
    try {
      await clearSimulatorFault({ equipmentId: 'ASM-001' });
      await controlSimulatorApi({ action: 'step' });
      await loadAll();
    } finally {
      setBusyAction(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center font-bold text-[#5D0D18]">Synchronizing TwinSense Factory Overview...</div>;
  }

  const summary = prodAnalysis?.summary;
  const pendingRec = recommendations.find((r) => r.status === 'PENDING_APPROVAL');

  return (
    <div className="p-6 space-y-6 bg-[#FFF9EB] min-h-screen text-[#2B0509]">
      {/* Hero Banner */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-gradient-to-r from-[#5D0D18] to-[#320409] p-6 rounded-3xl text-[#FFF9EB] shadow-xl">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-[#9FB2AC]">
            <Factory className="w-4 h-4" /> TwinSense Smart Factory #1 • Line A (Serial Workflow)
          </div>
          <h1 className="text-2xl font-black mt-1">Industrial Digital Twin &amp; Decision Intelligence</h1>
          <p className="text-xs text-[#FFF9EB]/80 mt-1">
            CNC-001 (120 u/hr) → ASM-001 (100 u/hr) → PKG-001 (110 u/hr) • Clock Tick #{simStatus?.tick ?? 0} ({simStatus?.simulationClockIso || 'Syncing'})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`px-3 py-1.5 rounded-xl text-[11px] font-mono font-bold ${
              mlHealth?.available ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-slate-950'
            }`}
          >
            Python ML/SimPy: {mlHealth?.available ? 'ONLINE (:8000)' : 'UNAVAILABLE'}
          </span>
          <Link
            to="/twin-3d"
            className="px-4 py-2 bg-[#FFF9EB] text-[#5D0D18] rounded-xl text-xs font-black flex items-center gap-1.5 hover:opacity-90"
          >
            Open 3D Digital Twin <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-red-100 border border-red-400 text-red-900 text-xs font-bold">
          {error}
        </div>
      )}

      {/* Simulator Playback & Fault Injection Bar */}
      <div className="bg-[#FFFDF7] p-4 rounded-2xl border border-[#9FB2AC]/40 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-bold text-[#5D0D18]">
          <Activity className="w-4 h-4" />
          <span>Simulation Clock Control:</span>
          <span className={`px-2 py-0.5 rounded font-mono text-[10px] ${simStatus?.running ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'}`}>
            {simStatus?.running ? 'RUNNING' : 'PAUSED'} • Seed {simStatus?.seed ?? 20260401}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            disabled={busyAction}
            onClick={() => handleSimControl(simStatus?.running ? 'pause' : 'start')}
            className="px-3 py-1.5 rounded-xl bg-[#5D0D18] text-[#FFF9EB] text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
          >
            {simStatus?.running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {simStatus?.running ? 'Pause' : 'Start'}
          </button>
          <button
            disabled={busyAction}
            onClick={() => handleSimControl('step')}
            className="px-3 py-1.5 rounded-xl bg-[#FFF9EB] border border-[#5D0D18]/40 text-[#5D0D18] text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
          >
            <StepForward className="w-3.5 h-3.5" /> Step Tick
          </button>
          <button
            disabled={busyAction}
            onClick={() => handleSimControl('reset')}
            className="px-3 py-1.5 rounded-xl bg-[#FFF9EB] border border-[#9FB2AC] text-[#2B0509] text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
          <button
            disabled={busyAction}
            onClick={handleInjectAssemblyDegradation}
            className="px-3 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
          >
            <AlertTriangle className="w-3.5 h-3.5" /> Inject ASM-001 Bearing Degradation
          </button>
          <button
            disabled={busyAction}
            onClick={handleRecoverAssembly}
            className="px-3 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
          >
            <Wrench className="w-3.5 h-3.5" /> Simulated PM Recovery
          </button>
        </div>
      </div>

      {/* Top Production KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#FFFDF7] p-5 rounded-2xl border border-[#9FB2AC]/40 shadow-sm">
          <div className="text-[11px] font-extrabold uppercase text-[#5D0D18]/70 flex items-center gap-1.5">
            <Gauge className="w-4 h-4 text-[#5D0D18]" /> Actual Line Throughput
          </div>
          <div className="text-2xl font-black font-mono mt-2 text-[#5D0D18]">
            {summary ? `${summary.actualThroughputPerHour} u/hr` : 'UNAVAILABLE'}
          </div>
          <div className="text-[11px] text-[#5D0D18]/70 mt-1">
            {summary
              ? `Nominal: ${summary.nominalThroughputPerHour} u/hr • Loss: ${summary.productionLossUnits} u/hr`
              : prodUnavailableReason || 'Waiting for production analysis'}
          </div>
        </div>

        <div className="bg-[#FFFDF7] p-5 rounded-2xl border border-[#9FB2AC]/40 shadow-sm">
          <div className="text-[11px] font-extrabold uppercase text-[#5D0D18]/70 flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-red-600" /> Root Bottleneck
          </div>
          <div className="text-2xl font-black font-mono mt-2 text-red-700">
            {summary?.rootBottleneckEquipmentId || twins.find((t) => t.isBottleneck)?.equipment?.equipmentId || 'ASM-001'}
          </div>
          <div className="text-[11px] text-[#5D0D18]/70 mt-1 truncate">
            {summary?.rootBottleneckReason || 'Lowest effective capacity station'}
          </div>
        </div>

        <div className="bg-[#FFFDF7] p-5 rounded-2xl border border-[#9FB2AC]/40 shadow-sm">
          <div className="text-[11px] font-extrabold uppercase text-[#5D0D18]/70 flex items-center gap-1.5">
            <Cpu className="w-4 h-4 text-[#5D0D18]" /> Line OEE &amp; WIP
          </div>
          <div className="text-2xl font-black font-mono mt-2 text-[#5D0D18]">
            {summary?.lineOeePct !== undefined && summary?.lineOeePct !== null ? `${summary.lineOeePct}%` : 'N/A'}
          </div>
          <div className="text-[11px] text-[#5D0D18]/70 mt-1">
            Total Buffer WIP: {summary?.totalWip ?? twins.reduce((acc, t) => acc + (t.queueSize || 0), 0)} units
          </div>
        </div>

        <div className="bg-[#FFFDF7] p-5 rounded-2xl border border-[#9FB2AC]/40 shadow-sm">
          <div className="text-[11px] font-extrabold uppercase text-[#5D0D18]/70 flex items-center gap-1.5">
            <Wrench className="w-4 h-4 text-[#5D0D18]" /> Recommended Decision
          </div>
          <div className="text-sm font-black mt-2 text-[#5D0D18] truncate">
            {pendingRec ? pendingRec.title : 'No Pending Recommendation'}
          </div>
          <Link to={pendingRec ? '/recommendations' : '/what-if'} className="text-[11px] font-bold text-[#7A1422] underline mt-2 inline-block">
            {pendingRec ? 'Review & Approve Decision →' : 'Run SimPy What-If Lab →'}
          </Link>
        </div>
      </div>

      {/* Serial Machine Health & Telemetry Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {twins.map((twin) => {
          const tel = twin.latestTelemetry || {};
          const eq = twin.equipment || {};
          const isAlert = ['WARNING', 'CRITICAL', 'BREAKDOWN'].includes(twin.operatingStatus);
          return (
            <div
              key={twin.id}
              className={`bg-[#FFFDF7] p-5 rounded-2xl border shadow-sm space-y-3 ${
                twin.isBottleneck ? 'border-red-500 ring-1 ring-red-400/40' : 'border-[#9FB2AC]/40'
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-black text-base text-[#5D0D18]">{eq.equipmentId}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-[#FFF9EB] border border-[#9FB2AC]/50 font-mono">
                      {twin.dataSource}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-[#5D0D18]/70">{eq.name}</div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-black ${
                    isAlert ? 'bg-red-100 text-red-800' : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {twin.operatingStatus}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs bg-[#FFF9EB] p-3 rounded-xl border border-[#9FB2AC]/30">
                <div>
                  <div className="text-[10px] opacity-70">Health (Model)</div>
                  <div className="font-mono font-black text-[#5D0D18]">{twin.healthScore?.toFixed(1)}%</div>
                </div>
                <div>
                  <div className="text-[10px] opacity-70">Fail Prob</div>
                  <div className="font-mono font-black text-[#5D0D18]">
                    {twin.predictedFailureProb !== null && twin.predictedFailureProb !== undefined
                      ? `${(twin.predictedFailureProb * 100).toFixed(1)}%`
                      : 'N/A'}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] opacity-70">Compliance</div>
                  <div className="font-mono font-black text-[#5D0D18]">{twin.complianceScore?.toFixed(1)}%</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                <div>Temp: <strong>{tel.temperature ?? 'N/A'} °C</strong></div>
                <div>Vib: <strong>{tel.vibration ?? 'N/A'} mm/s</strong></div>
                <div>RPM: <strong>{tel.rpm ?? 'N/A'}</strong></div>
                <div>Cap: <strong>{twin.effectiveCapacityPerHour}/{twin.nominalCapacityPerHour} u/hr</strong></div>
                <div>Queue: <strong>{twin.queueSize} units</strong></div>
                <div>Tool Wear: <strong>{tel.toolWear ?? 'N/A'} min</strong></div>
              </div>

              <div className="pt-2 flex items-center justify-between border-t border-[#9FB2AC]/30 text-[11px] font-bold">
                <Link to="/predictive" className="text-[#5D0D18] hover:underline">ML Diagnostics →</Link>
                <Link to="/what-if" className="text-[#7A1422] hover:underline">Simulate What-If →</Link>
              </div>
            </div>
          );
        })}
      </div>

      {/* Supporting Heavy Equipment Governance Environment Card (CRANE-MAX-101) */}
      {craneTwin && (
        <div className="bg-[#FFFDF7] p-5 rounded-2xl border border-[#9FB2AC]/40 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#5D0D18]/70">
              Supporting Governance Environment • CLAUSEGUARD Heavy Equipment Layer
            </div>
            <div className="text-sm font-black text-[#5D0D18] mt-0.5">
              {craneTwin.equipment?.equipmentId} — {craneTwin.equipment?.name}
            </div>
            <div className="text-xs text-[#5D0D18]/80 mt-0.5">
              Compliance Score: <strong>{craneTwin.complianceScore}%</strong> • Governance Risk: <strong>{craneTwin.governanceRiskScore}</strong> • Load-Radius Envelope &amp; Payment Hold Enforcement Active
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/compliance" className="px-3 py-2 rounded-xl bg-[#FFF9EB] border border-[#5D0D18]/30 text-xs font-bold text-[#5D0D18]">
              Compliance Engine
            </Link>
            <Link to="/adjudication" className="px-3 py-2 rounded-xl bg-[#5D0D18] text-xs font-bold text-[#FFF9EB]">
              Financial Adjudication
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};
