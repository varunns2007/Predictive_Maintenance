import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import { fetchEquipment, fetchTelemetry } from '../../services/api';
import { Equipment, Telemetry } from '../../types';
import { 
  MapPin, 
  Search,
  Clock
} from 'lucide-react';

const createMarkerIcon = (status: string) => {
  const color = status === 'Operational' ? '#5D0D18' : status === 'Warning' ? '#7A1422' : '#320409';
  return L.divIcon({
    className: 'custom-leaflet-marker',
    html: `
      <div style="
        background-color: ${color};
        width: 20px;
        height: 20px;
        border-radius: 50%;
        border: 3px solid #FFF9EB;
        box-shadow: 0 4px 12px rgba(93,13,24,0.4);
      "></div>
    `,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
  });
};

export const LiveMonitoringDashboard: React.FC = () => {
  const [equipments, setEquipments] = useState<Equipment[]>([]);
  const [telemetryFeed, setTelemetryFeed] = useState<Telemetry[]>([]);
  const [selectedEqId, setSelectedEqId] = useState<string>('All');
  const [search, setSearch] = useState('');

  const loadData = () => {
    fetchEquipment().then(setEquipments).catch(console.error);
    fetchTelemetry({ limit: 30 }).then(setTelemetryFeed).catch(console.error);
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 5000);
    return () => clearInterval(interval);
  }, []);

  const filteredEquipment = equipments.filter(eq => {
    const matchesSearch = eq.equipmentId.toLowerCase().includes(search.toLowerCase()) || eq.name.toLowerCase().includes(search.toLowerCase());
    const matchesSelect = selectedEqId === 'All' || eq.id === selectedEqId;
    return matchesSearch && matchesSelect;
  });

  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col md:flex-row overflow-hidden bg-[#FFF9EB] text-[#2B0509]">
      {/* Left Control & Telemetry Feed Drawer */}
      <div className="w-full md:w-80 bg-[#FFFDF7] border-r border-[#9FB2AC]/40 flex flex-col h-full z-10 shadow-sm">
        {/* Search & Filter Header */}
        <div className="p-4 border-b border-[#9FB2AC]/30 space-y-3 bg-[#FFF9EB]">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-[#5D0D18] flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#5D0D18]" />
              Live GIS Fleet Telemetry
            </h2>
            <span className="text-[10px] px-2 py-0.5 rounded-lg bg-[#5D0D18] text-[#FFF9EB] font-mono font-bold flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#FFF9EB] animate-ping"></span> 5s STREAM
            </span>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#5D0D18] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Filter equipment on map..."
              className="w-full pl-8 pr-3 py-1.5 bg-[#FFFDF7] border border-[#9FB2AC]/50 rounded-xl text-xs text-[#2B0509] font-medium placeholder:text-[#5D0D18]/50 focus:outline-none focus:border-[#5D0D18]"
            />
          </div>

          <select
            value={selectedEqId}
            onChange={e => setSelectedEqId(e.target.value)}
            className="w-full bg-[#FFFDF7] border border-[#9FB2AC]/50 text-xs text-[#5D0D18] font-bold rounded-xl px-3 py-1.5 focus:outline-none focus:border-[#5D0D18]"
          >
            <option value="All">All 50 Fleet Assets</option>
            {equipments.map(eq => (
              <option key={eq.id} value={eq.id}>{eq.equipmentId} - {eq.name}</option>
            ))}
          </select>
        </div>

        {/* Realtime Telemetry Feed List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2.5 bg-[#FFF9EB]">
          <div className="text-[10px] font-black text-[#5D0D18] uppercase tracking-wider px-1 flex items-center gap-1">
            <Clock className="w-3 h-3 text-[#5D0D18]" /> Ingested Telemetry Feed
          </div>

          {telemetryFeed.map(t => (
            <div
              key={t.id}
              className="p-3 bg-[#FFFDF7] rounded-xl border border-[#9FB2AC]/40 hover:border-[#5D0D18] text-xs space-y-1.5 transition-all shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono font-black text-[#5D0D18]">{t.equipment?.equipmentId || 'EQ-101'}</span>
                <span className="text-[10px] text-[#5D0D18]/70 font-mono font-bold">{new Date(t.timestamp).toLocaleTimeString()}</span>
              </div>
              <div className="grid grid-cols-2 gap-1 text-[11px] text-[#5D0D18] font-semibold">
                <span>Payload: <strong className="text-[#5D0D18] font-extrabold">{t.weight ? `${t.weight}kg` : 'N/A'}</strong></span>
                <span>Temp: <strong className="text-[#5D0D18] font-extrabold">{(t.motorTemperature ?? t.temperature) !== undefined ? `${t.motorTemperature ?? t.temperature}°C` : 'N/A'}</strong></span>
              </div>
              <div className="text-[10px] text-[#5D0D18]/70 font-mono font-bold truncate">
                GPS: {t.lat.toFixed(4)}, {t.lng.toFixed(4)}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Main Full-Screen GIS Leaflet Map */}
      <div className="flex-1 relative h-full">
        <MapContainer
          center={[18.5, 30.0]}
          zoom={3}
          scrollWheelZoom={true}
          style={{ width: '100%', height: '100%' }}
        >
          <TileLayer
            attribution='&copy; <a href="https://carto.com/">CartoDB</a> Positron'
            url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
          />

          {filteredEquipment.map((eq) => (
            <Marker
              key={eq.id}
              position={[eq.lat, eq.lng]}
              icon={createMarkerIcon(eq.status)}
            >
              <Popup>
                <div className="p-1 space-y-2 min-w-[200px] text-[#2B0509]">
                  <div className="flex items-center justify-between border-b border-[#9FB2AC]/40 pb-2">
                    <span className="font-mono font-black text-[#5D0D18] text-sm">{eq.equipmentId}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded font-bold uppercase bg-[#5D0D18] text-[#FFF9EB]">
                      {eq.status}
                    </span>
                  </div>

                  <div className="text-xs font-black text-[#5D0D18]">{eq.name}</div>
                  <div className="text-[11px] text-[#5D0D18]/80 font-bold">{eq.industry}</div>

                  <div className="space-y-1 bg-[#FFF9EB] p-2 rounded-xl text-[11px] border border-[#9FB2AC]/40">
                    <div className="flex justify-between font-semibold">
                      <span className="text-[#5D0D18]">Risk Score:</span>
                      <span className="font-black text-[#5D0D18]">{eq.currentRisk.toFixed(1)} / 100</span>
                    </div>
                    <div className="flex justify-between font-semibold">
                      <span className="text-[#5D0D18]">GPS Coords:</span>
                      <span className="font-mono text-[#5D0D18] font-bold">{eq.lat.toFixed(3)}, {eq.lng.toFixed(3)}</span>
                    </div>
                  </div>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>
    </div>
  );
};
