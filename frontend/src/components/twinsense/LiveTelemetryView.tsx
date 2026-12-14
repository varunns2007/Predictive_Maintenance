import React, { useEffect, useState } from 'react';
import {
  fetchMqttStatus,
  fetchTelemetry,
  ingestTelemetryApi,
} from '../../services/api';
import { Activity, Radio, Wifi } from 'lucide-react';

export const LiveTelemetryView: React.FC = () => {
  const [telemetries, setTelemetries] = useState<any[]>([]);
  const [mqttStatus, setMqttStatus] = useState<any | null>(null);
  const [sendingTest, setSendingTest] = useState(false);

  const loadData = async () => {
    try {
      const [tel, mqtt] = await Promise.all([
        fetchTelemetry({ limit: 40 }),
        fetchMqttStatus(),
      ]);
      setTelemetries(tel || []);
      setMqttStatus(mqtt);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadData();
    const timer = setInterval(loadData, 5000);
    return () => clearInterval(timer);
  }, []);

  const handleSendSampleMqttPacket = async () => {
    setSendingTest(true);
    try {
      await ingestTelemetryApi({
        equipmentId: 'ASM-001',
        dataSource: 'PHYSICAL_MQTT',
        temperature: 48.2,
        vibration: 1.65,
        rpm: 1515,
        torque: 40.8,
        toolWear: 55.0,
        motorCurrent: 13.1,
        cycleTimeSec: 36.0,
        queueSize: 5,
        energyKwh: 12.6,
        sensorHealth: 99.8,
      });
      await loadData();
    } finally {
      setSendingTest(false);
    }
  };

  return (
    <div className="p-6 space-y-6 bg-[#FFF9EB] min-h-screen text-[#2B0509]">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#FFFDF7] p-5 rounded-2xl border border-[#9FB2AC]/40 shadow-sm">
        <div>
          <h1 className="text-xl font-black text-[#5D0D18] flex items-center gap-2">
            <Activity className="w-5 h-5" /> Live Multi-Channel Telemetry &amp; IoT Ingestion
          </h1>
          <p className="text-xs text-[#5D0D18]/70 font-semibold mt-0.5">
            Unified ingestion pipeline for virtual simulated machines and ESP32/MQTT physical sensors with explicit data-source and stale-reading labels
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`px-3 py-1.5 rounded-xl text-[11px] font-mono font-bold flex items-center gap-1.5 ${mqttStatus?.connected ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-800'}`}>
            <Wifi className="w-3.5 h-3.5" />
            MQTT ({mqttStatus?.topic}): {mqttStatus?.connected ? 'CONNECTED' : 'STANDBY / VIRTUAL MODE'}
          </span>
          <button
            onClick={handleSendSampleMqttPacket}
            disabled={sendingTest}
            className="px-3.5 py-2 rounded-xl bg-[#5D0D18] text-[#FFF9EB] text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
          >
            <Radio className="w-3.5 h-3.5" /> Test Physical/MQTT Packet
          </button>
        </div>
      </div>

      <div className="bg-[#FFFDF7] p-5 rounded-2xl border border-[#9FB2AC]/40 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead>
            <tr className="border-b border-[#9FB2AC]/40 font-mono text-[10px] uppercase text-[#5D0D18]">
              <th className="py-2">Time</th>
              <th>Asset</th>
              <th>Source</th>
              <th>Status</th>
              <th>Temp (°C)</th>
              <th>Vib (mm/s)</th>
              <th>RPM</th>
              <th>Torque (Nm)</th>
              <th>Wear (min)</th>
              <th>Cycle / Load</th>
              <th>Queue</th>
            </tr>
          </thead>
          <tbody>
            {telemetries.map((t) => (
              <tr key={t.id} className="border-b border-[#9FB2AC]/20 font-mono">
                <td className="py-2">{new Date(t.timestamp).toLocaleTimeString()}</td>
                <td className="font-black text-[#5D0D18]">{t.equipment?.equipmentId}</td>
                <td>
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${t.dataSource === 'PHYSICAL_MQTT' ? 'bg-blue-100 text-blue-800' : 'bg-[#FFF9EB] border border-[#9FB2AC]'}`}>
                    {t.dataSource || 'VIRTUAL_SIM'}
                  </span>
                  {t.isStale && <span className="ml-1 px-1 py-0.5 rounded bg-red-100 text-red-800 text-[9px]">STALE</span>}
                </td>
                <td>{t.operatingStatus || t.alarmStatus || 'NORMAL'}</td>
                <td>{t.motorTemperature ?? 'N/A'}</td>
                <td>{t.vibration ?? 'N/A'}</td>
                <td>{t.rpm ?? 'N/A'}</td>
                <td>{t.torque ?? 'N/A'}</td>
                <td>{t.toolWear ?? 'N/A'}</td>
                <td>{t.cycleTimeSec ? `${t.cycleTimeSec}s` : (t.weight ? `${t.weight}kg` : 'N/A')}</td>
                <td>{t.queueSize ?? '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
