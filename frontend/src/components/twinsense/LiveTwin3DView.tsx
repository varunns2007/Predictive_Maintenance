import React, { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { fetchDigitalTwins, fetchSimulations } from '../../services/api';
import { FactoryTwin3D, TwinStationProps } from '../twin/FactoryTwin3D';
import { Layers, RefreshCw } from 'lucide-react';

export const LiveTwin3DView: React.FC = () => {
  const [liveTwins, setLiveTwins] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<string>('ASM-001');
  const [simScenarios, setSimScenarios] = useState<any[]>([]);
  const [previewScenarioId, setPreviewScenarioId] = useState<string>('LIVE');
  const [socketConnected, setSocketConnected] = useState(false);

  const loadData = async () => {
    try {
      const [twinRes, simRuns] = await Promise.all([
        fetchDigitalTwins('manufacturing'),
        fetchSimulations(),
      ]);
      setLiveTwins(twinRes.twins || []);
      const latestRun = simRuns?.[0];
      setSimScenarios(latestRun?.scenarios || []);
    } catch (err) {
      console.error('Error loading 3D twin data:', err);
    }
  };

  useEffect(() => {
    loadData();
    const socket = io('http://localhost:5000', { transports: ['websocket', 'polling'] });
    socket.on('connect', () => setSocketConnected(true));
    socket.on('disconnect', () => setSocketConnected(false));
    socket.on('twin:sync', () => loadData());
    const timer = setInterval(loadData, 5000);
    return () => {
      socket.disconnect();
      clearInterval(timer);
    };
  }, []);

  const isPreview = previewScenarioId !== 'LIVE';
  const activeScenario = simScenarios.find((s) => s.id === previewScenarioId);

  let stations: TwinStationProps[] = liveTwins.map((t) => ({
    equipmentId: t.equipment?.equipmentId,
    name: t.equipment?.name,
    operatingStatus: t.operatingStatus,
    healthScore: t.healthScore,
    effectiveCapacityPerHour: t.effectiveCapacityPerHour,
    nominalCapacityPerHour: t.nominalCapacityPerHour,
    queueSize: t.queueSize,
    isBottleneck: Boolean(t.isBottleneck),
    latestTelemetry: t.latestTelemetry,
  }));

  if (isPreview && activeScenario) {
    try {
      const parsedAssump = JSON.parse(activeScenario.assumptionsJson || '{}');
      const simStates: any[] = parsedAssump.simulatedTwinStates || [];
      if (simStates.length > 0) {
        stations = stations.map((st) => {
          const match = simStates.find((s) => s.equipmentId === st.equipmentId);
          if (!match) return st;
          return {
            ...st,
            operatingStatus: match.operatingStatus,
            effectiveCapacityPerHour: match.effectiveCapacityPerHour,
            isBottleneck: Boolean(match.isBottleneck),
            queueSize: match.simulatedQueue ?? st.queueSize,
          };
        });
      }
    } catch { /* fallback to live */ }
  }

  const selectedStation = stations.find((s) => s.equipmentId === selectedId) || stations[0];
  const selectedLiveRow = liveTwins.find((t) => t.equipment?.equipmentId === selectedId);

  return (
    <div className="p-6 space-y-5 bg-[#FFF9EB] min-h-screen text-[#2B0509]">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#FFFDF7] p-5 rounded-2xl border border-[#9FB2AC]/40 shadow-sm">
        <div>
          <h1 className="text-xl font-black text-[#5D0D18] flex items-center gap-2">
            <Layers className="w-5 h-5" /> Interactive 3D Factory Digital Twin (Three.js)
          </h1>
          <p className="text-xs text-[#5D0D18]/70 font-semibold mt-0.5">
            Real-time Socket.IO state synchronization • Live production twin isolated from hypothetical simulation previews
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold ${socketConnected ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
            Socket.IO: {socketConnected ? 'SYNCED' : 'POLLING'}
          </span>

          <select
            value={previewScenarioId}
            onChange={(e) => setPreviewScenarioId(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-[#FFF9EB] border border-[#5D0D18]/40 text-xs font-bold text-[#5D0D18]"
          >
            <option value="LIVE">Live Synchronized Twin (Actual State)</option>
            {simScenarios.map((sc) => (
              <option key={sc.id} value={sc.id}>
                Sim Preview: {sc.scenarioLabel}
              </option>
            ))}
          </select>

          <button
            onClick={loadData}
            className="px-3 py-1.5 rounded-xl bg-[#5D0D18] text-[#FFF9EB] text-xs font-bold flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
      </div>

      <FactoryTwin3D
        stations={stations}
        selectedId={selectedId}
        onSelectStation={setSelectedId}
        isSimulationPreview={isPreview}
        previewLabel={activeScenario?.scenarioLabel}
      />

      {selectedStation && (
        <div className="bg-[#FFFDF7] p-5 rounded-2xl border border-[#9FB2AC]/40 shadow-sm grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
          <div>
            <div className="text-[10px] uppercase font-bold text-[#5D0D18]/60">Selected Station</div>
            <div className="text-base font-black font-mono text-[#5D0D18] mt-1">{selectedStation.equipmentId}</div>
            <div className="font-semibold">{selectedStation.name}</div>
          </div>
          <div>
            <div className="text-[10px] uppercase font-bold text-[#5D0D18]/60">Twin Status &amp; Capacity</div>
            <div className="font-mono font-bold mt-1">Status: {selectedStation.operatingStatus}</div>
            <div className="font-mono">Output: {selectedStation.effectiveCapacityPerHour} / {selectedStation.nominalCapacityPerHour} u/hr</div>
          </div>
          <div>
            <div className="text-[10px] uppercase font-bold text-[#5D0D18]/60">Telemetry Snapshot</div>
            <div className="font-mono mt-1">
              Temp: {selectedLiveRow?.latestTelemetry?.temperature ?? 'N/A'}°C | Vib: {selectedLiveRow?.latestTelemetry?.vibration ?? 'N/A'} mm/s
            </div>
            <div className="font-mono">
              RPM: {selectedLiveRow?.latestTelemetry?.rpm ?? 'N/A'} | Queue: {selectedStation.queueSize}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase font-bold text-[#5D0D18]/60">Sync Metadata</div>
            <div className="font-mono mt-1">Version: v{selectedLiveRow?.version ?? 1}</div>
            <div className="font-mono truncate">Clock: {selectedLiveRow?.simulationClock || 'N/A'}</div>
          </div>
        </div>
      )}
    </div>
  );
};
