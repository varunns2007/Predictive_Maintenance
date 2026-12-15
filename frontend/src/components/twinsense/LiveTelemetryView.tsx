import React, { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import {
  fetchDigitalTwins,
  fetchMqttStatus,
  ingestTelemetryApi,
} from '../../services/api';
import { Radio } from 'lucide-react';

export const LiveTelemetryView: React.FC = () => {
  const [twins, setTwins] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<string>('ASM-001');
  const [mqttStatus, setMqttStatus] = useState<any | null>(null);
  const [sending, setSending] = useState(false);

  const loadData = async () => {
    try {
      const [twinRes, mqtt] = await Promise.all([
        fetchDigitalTwins('manufacturing'),
        fetchMqttStatus(),
      ]);
      setTwins(twinRes.twins || []);
      setMqttStatus(mqtt);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadData();
    const socket = io({ transports: ['websocket', 'polling'] });
    socket.on('twin:sync', () => loadData());
    const timer = setInterval(loadData, 5000);
    return () => {
      socket.disconnect();
      clearInterval(timer);
    };
  }, []);

  const handleSendTestMqtt = async () => {
    setSending(true);
    try {
      await ingestTelemetryApi({
        equipmentId: selectedId,
        dataSource: 'PHYSICAL_MQTT',
        temperature: 49.5,
        vibration: 1.7,
        rpm: 1510,
        torque: 41.0,
        toolWear: 54.0,
        motorCurrent: 13.0,
        cycleTimeSec: 36.0,
        queueSize: 5,
        sensorHealth: 99.8,
      });
      await loadData();
    } finally {
      setSending(false);
    }
  };

  const activeTwin =
    twins.find((t) => t.equipment?.equipmentId === selectedId) || twins[0];
  const tel = activeTwin?.latestTelemetry || {};
  const sourceBadge = activeTwin?.dataSource || 'VIRTUAL_SIM';

  const tempVal = tel.temperature;
  const vibVal = tel.vibration;
  const rpmVal = tel.rpm;
  const cycleVal = tel.cycleTimeSec ?? activeTwin?.currentCycleTimeSec;
  const queueVal = tel.queueSize ?? activeTwin?.queueSize;

  const rows = [
    {
      label: 'Temperature',
      value: tempVal !== null && tempVal !== undefined ? `${tempVal} °C` : 'N/A',
      alert: typeof tempVal === 'number' && tempVal >= 72,
    },
    {
      label: 'Vibration',
      value: vibVal !== null && vibVal !== undefined ? `${vibVal} mm/s` : 'N/A',
      alert: typeof vibVal === 'number' && vibVal >= 3.8,
    },
    {
      label: 'Rotational speed',
      value: rpmVal !== null && rpmVal !== undefined ? `${Number(rpmVal).toLocaleString()} RPM` : 'N/A',
      alert: typeof rpmVal === 'number' && (rpmVal < 1150 || rpmVal > 1950),
    },
    {
      label: 'Cycle time',
      value: cycleVal !== null && cycleVal !== undefined ? `${Math.round(cycleVal)} sec` : 'N/A',
      alert: typeof cycleVal === 'number' && cycleVal >= 45,
    },
    {
      label: 'Queue size',
      value: queueVal !== null && queueVal !== undefined ? `${queueVal} units` : 'N/A',
      alert: typeof queueVal === 'number' && queueVal >= 14,
    },
  ];

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-5 text-zinc-100">
      {/* Machine Selector Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {['CNC-001', 'ASM-001', 'PKG-001'].map((id) => (
            <button
              key={id}
              onClick={() => setSelectedId(id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-mono font-bold border transition-all ${
                selectedId === id
                  ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                  : 'bg-[#121215] text-zinc-400 border-zinc-800 hover:text-white'
              }`}
            >
              {id}
            </button>
          ))}
        </div>

        <button
          onClick={handleSendTestMqtt}
          disabled={sending}
          className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium flex items-center gap-1.5 disabled:opacity-50"
        >
          <Radio className="w-3.5 h-3.5 text-emerald-400" /> Test Physical/MQTT Packet
        </button>
      </div>

      {/* Clean Sensor Stream Card */}
      <div className="bg-[#121215] border border-zinc-800 rounded-2xl p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-base font-bold text-white tracking-tight">
            {activeTwin?.equipment?.equipmentId || selectedId} sensor stream
          </h1>
          <span className="px-3 py-1 rounded-full bg-zinc-800/90 text-zinc-200 text-[11px] font-mono font-semibold">
            {sourceBadge}
          </span>
        </div>

        <div className="border-t border-zinc-800" />

        <div className="space-y-3.5">
          {rows.map((r) => (
            <div key={r.label} className="flex items-center justify-between text-sm">
              <span className="text-zinc-300">{r.label}</span>
              <span
                className={`font-mono font-semibold ${
                  r.alert ? 'text-orange-500' : 'text-emerald-400'
                }`}
              >
                {r.value}
              </span>
            </div>
          ))}
        </div>

        <div className="border-t border-zinc-800" />

        <div className="flex items-center justify-between text-xs">
          <span className="text-zinc-300">MQTT broker</span>
          <span
            className={`font-medium ${
              mqttStatus?.connected ? 'text-emerald-400' : 'text-zinc-400'
            }`}
          >
            {mqttStatus?.connected ? 'Connected' : 'Standby (Virtual stream active)'}
          </span>
        </div>

        <div className="text-[11px] text-zinc-500">
          {tel.isStale
            ? 'Warning: stale sensor reading detected.'
            : `Live measurements • Last synced ${activeTwin?.lastSyncAt ? new Date(activeTwin.lastSyncAt).toLocaleTimeString() : 'just now'}`}
        </div>
      </div>
    </div>
  );
};
