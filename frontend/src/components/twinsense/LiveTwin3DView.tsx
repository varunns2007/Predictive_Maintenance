import React, { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { fetchDigitalTwins, fetchSimulations } from '../../services/api';
import { FactoryTwin3D, TwinStationProps } from '../twin/FactoryTwin3D';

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
      setSimScenarios(simRuns?.[0]?.scenarios || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadData();
    const socket = io({ transports: ['websocket', 'polling'] });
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
      const simStates: any[] = JSON.parse(activeScenario.assumptionsJson || '{}').simulatedTwinStates || [];
      if (simStates.length > 0) {
        stations = stations.map((st) => {
          const match = simStates.find((s) => s.equipmentId === st.equipmentId);
          return match
            ? {
                ...st,
                operatingStatus: match.operatingStatus,
                effectiveCapacityPerHour: match.effectiveCapacityPerHour,
                isBottleneck: Boolean(match.isBottleneck),
                queueSize: match.simulatedQueue ?? st.queueSize,
              }
            : st;
        });
      }
    } catch { /* fallback */ }
  }

  const selected = stations.find((s) => s.equipmentId === selectedId) || stations[0];
  const selectedRow = liveTwins.find((t) => t.equipment?.equipmentId === selectedId);

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-4 text-zinc-100">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#121215] p-4 rounded-2xl border border-zinc-800">
        <div>
          <h1 className="text-base font-bold text-white">3D factory digital twin</h1>
          <p className="text-xs text-zinc-400">
            Click a machine to inspect • {socketConnected ? 'Socket.IO live' : 'Polling sync'}
          </p>
        </div>

        <select
          value={previewScenarioId}
          onChange={(e) => setPreviewScenarioId(e.target.value)}
          className="px-3 py-1.5 rounded-lg bg-[#09090b] border border-zinc-800 text-xs text-zinc-200"
        >
          <option value="LIVE">Live Synchronized Twin</option>
          {simScenarios.map((sc) => (
            <option key={sc.id} value={sc.id}>
              Preview: {sc.scenarioLabel}
            </option>
          ))}
        </select>
      </div>

      <FactoryTwin3D
        stations={stations}
        selectedId={selectedId}
        onSelectStation={setSelectedId}
        isSimulationPreview={isPreview}
        previewLabel={activeScenario?.scenarioLabel}
      />

      {selected && (
        <div className="bg-[#121215] border border-zinc-800 rounded-2xl p-4 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          <div>
            <div className="text-zinc-500">Station</div>
            <div className="font-mono font-bold text-white mt-0.5">{selected.equipmentId}</div>
          </div>
          <div>
            <div className="text-zinc-500">Status &amp; Output</div>
            <div className="font-mono text-zinc-200 mt-0.5">
              {selected.operatingStatus} • {selected.effectiveCapacityPerHour}/{selected.nominalCapacityPerHour} u/hr
            </div>
          </div>
          <div>
            <div className="text-zinc-500">Temperature / Vibration</div>
            <div className="font-mono text-zinc-200 mt-0.5">
              {selectedRow?.latestTelemetry?.temperature ?? 'N/A'}°C • {selectedRow?.latestTelemetry?.vibration ?? 'N/A'} mm/s
            </div>
          </div>
          <div>
            <div className="text-zinc-500">Health / Queue</div>
            <div className="font-mono text-zinc-200 mt-0.5">
              {Math.round(selected.healthScore)}% • {selected.queueSize} units
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
