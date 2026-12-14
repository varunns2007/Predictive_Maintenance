import React, { useEffect, useState } from 'react';
import { fetchEquipment, fetchViolations, fetchPayments, fetchPredictiveAI } from '../../services/api';
import { Equipment, Violation, PredictiveAI } from '../../types';
import { 
  Truck, 
  ShieldCheck, 
  AlertTriangle, 
  DollarSign, 
  Activity, 
  TrendingUp,
  FileCheck,
  Zap,
  Weight,
  Gauge,
  Sparkles,
  Shield,
  MessageSquare,
  ExternalLink
} from 'lucide-react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';

export const ExecutiveDashboard: React.FC = () => {
  const [equipments, setEquipments] = useState<Equipment[]>([]);
  const [violations, setViolations] = useState<Violation[]>([]);
  const [predictive, setPredictive] = useState<PredictiveAI[]>([]);
  const [frozenCount, setFrozenCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([fetchEquipment(), fetchViolations(), fetchPayments(), fetchPredictiveAI()])
      .then(([eqData, vioData, payData, predData]) => {
        setEquipments(eqData);
        setViolations(vioData);
        setPredictive(predData || []);
        const holds = payData.paymentHolds || [];
        setFrozenCount(holds.filter((h: any) => h.status === 'Frozen').length);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const crane: Partial<Equipment> = equipments[0] || {
    equipmentId: 'CRANE-MAX-101',
    name: 'Titan Heavy Duty Tower Crane #101',
    type: 'Tower Crane',
    industry: 'Construction & Heavy Infrastructure',
    status: 'Operational',
    currentRisk: 18.5,
    complianceScore: 96.8,
    riskCategory: 'Low',
    telemetries: [],
  };

  const latestTele = crane.telemetries && crane.telemetries[0];
  const currentWeight = latestTele?.weight || 8400;
  const currentVibration = latestTele?.vibration || 2.1;
  const currentWind = latestTele?.windSpeed || 24.5;
  const engineHours = latestTele?.engineHours || 1850.5;

  const sampleBreachMessage = `🚨 *CRANE COMPLIANCE BREACH ALERT* 🚨\n\n*Equipment ID:* CRANE-MAX-101 (Titan Heavy Duty Tower Crane #101)\n*Violation Type:* OVERLOAD BREACH\n*Severity:* CRITICAL\n*Measured Sensor Value:* 11,800 kg\n*Strictest Enforced Limit:* 10,000 kg (Rental Agreement Clause 4.1)\n*Operator:* Carlos Mendez\n*Governance Action:* Vendor Payment FROZEN Automatically\n*Timestamp:* ${new Date().toLocaleTimeString()}\n\n_AI-Powered Equipment Compliance & Risk Governance Platform_`;

  const directWhatsAppUrl = `https://wa.me/919363638758?text=${encodeURIComponent(sampleBreachMessage)}`;

  const kpis = [
    { title: 'POC Tower Crane', value: 'CRANE-MAX-101', sub: 'Liebherr 280 EC-H 12', icon: Truck, bg: 'bg-[#FFFDF7]', text: 'text-[#5D0D18]', border: 'border-[#9FB2AC]/40' },
    { title: 'Current Payload Weight', value: `${currentWeight.toLocaleString()} kg`, sub: 'Strictest Limit: 10,000 kg', icon: Weight, bg: 'bg-[#FFFDF7]', text: 'text-[#5D0D18]', border: 'border-[#9FB2AC]/40' },
    { title: 'Sustained Wind Speed', value: `${currentWind} km/h`, sub: 'Insurance Limit: 45 km/h', icon: Activity, bg: 'bg-[#FFFDF7]', text: 'text-[#5D0D18]', border: 'border-[#9FB2AC]/40' },
    { title: 'Operating Engine Hours', value: `${engineHours} hrs`, sub: 'Service Interval: 2,000 hrs', icon: Gauge, bg: 'bg-[#FFFDF7]', text: 'text-[#5D0D18]', border: 'border-[#9FB2AC]/40' },
    { title: 'Frozen Vendor Invoices', value: frozenCount, sub: 'Auto Payment Governance', icon: DollarSign, bg: 'bg-[#FFFDF7]', text: 'text-[#5D0D18]', border: 'border-[#9FB2AC]/40' },
    { title: 'Overall Compliance Score', value: `${crane.complianceScore?.toFixed(1) || 96.8}%`, sub: '4-Way Rule Alignment', icon: FileCheck, bg: 'bg-[#FFFDF7]', text: 'text-[#5D0D18]', border: 'border-[#9FB2AC]/40' },
  ];

  const riskTrendData = [
    { time: '08:00', weight: 8200, riskIndex: 12 },
    { time: '10:00', weight: 9400, riskIndex: 18 },
    { time: '12:00', weight: 11800, riskIndex: 82 },
    { time: '14:00', weight: 8900, riskIndex: 24 },
    { time: '16:00', weight: 9100, riskIndex: 28 },
    { time: '18:00', weight: 8100, riskIndex: 15 },
  ];

  const ruleEnvelopeData = [
    { source: 'Manufacturer Specs', limit: '12,000 kg', note: 'Liebherr Structural Max' },
    { source: 'Government Rules', limit: '11,000 kg', note: 'OSHA Urban Maritime Rule' },
    { source: 'Insurance Policy', limit: '10,000 kg', note: 'Allianz Charter Policy' },
    { source: 'Rental Contract', limit: '10,000 kg', note: 'Titan Lease Clause 4.1' },
  ];

  return (
    <div className="p-6 space-y-6 bg-[#FFF9EB] min-h-screen text-[#2B0509]">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-gradient-to-r from-[#5D0D18] via-[#470810] to-[#320409] p-6 rounded-3xl text-[#FFF9EB] shadow-xl border border-[#7A1422]">
        <div>
          <h1 className="text-xl font-black flex items-center gap-3">
            AI-Powered Equipment Compliance &amp; Risk Governance Platform
            <span className="text-xs px-3 py-1 rounded-full bg-[#FFF9EB] text-[#5D0D18] font-bold font-mono shadow-sm">
              Single Tower Crane POC
            </span>
          </h1>
          <p className="text-xs text-[#9FB2AC] mt-1 font-semibold">
            Automated Contract, Insurance, Manufacturer &amp; Government Alignment Engine for Crane CRANE-MAX-101.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <a
            href={directWhatsAppUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2 bg-[#FFF9EB] hover:bg-[#FFFDF7] text-[#5D0D18] font-black rounded-xl text-xs flex items-center gap-2 shadow-md transition-all border border-[#FFF9EB]"
          >
            <MessageSquare className="w-4 h-4 text-[#5D0D18]" /> Direct WhatsApp Warning <ExternalLink className="w-3.5 h-3.5 text-[#5D0D18]" />
          </a>
        </div>
      </div>

      {/* Predictive AI Alert Banner with 1-Click WhatsApp Direct Button */}
      <div className="bg-[#FFFDF7] border-2 border-[#5D0D18] p-5 rounded-2xl shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-2xl bg-[#5D0D18] text-[#FFF9EB] shrink-0">
            <Sparkles className="w-6 h-6 animate-pulse text-[#FFF9EB]" />
          </div>
          <div>
            <div className="text-xs font-black text-[#5D0D18] uppercase tracking-wider flex items-center gap-2">
              <span>Predictive AI Mechanical Failure &amp; Overload Forecast</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-[#5D0D18] text-[#FFF9EB] font-mono font-bold">94% PROBABILITY</span>
            </div>
            <p className="text-xs text-[#2B0509] font-semibold mt-1">
              Current heavy lifting trend indicates a <strong className="text-[#5D0D18] font-black">94% probability of payload overload within 20 minutes</strong>. Hydraulic pump pressure suggests pump failure within <strong className="text-[#5D0D18] font-black">3 operating days</strong>.
            </p>
          </div>
        </div>

        <a
          href={directWhatsAppUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="px-5 py-3 bg-[#5D0D18] hover:bg-[#7A1422] text-[#FFF9EB] text-xs font-black rounded-xl shadow-lg shrink-0 flex items-center gap-2 transition-all"
        >
          <MessageSquare className="w-4.5 h-4.5 text-[#FFF9EB]" /> Open Overload Warning in WhatsApp <ExternalLink className="w-4 h-4 text-[#FFF9EB]" />
        </a>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {kpis.map((kpi, i) => {
          const Icon = kpi.icon;
          return (
            <div
              key={i}
              className={`${kpi.bg} p-4 rounded-2xl border ${kpi.border} hover:border-[#5D0D18] transition-all shadow-sm hover:shadow-md group`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#5D0D18]">{kpi.title}</span>
                <div className="p-2 rounded-xl bg-[#FFF9EB] border border-[#9FB2AC]/40">
                  <Icon className={`w-4 h-4 ${kpi.text}`} />
                </div>
              </div>
              <div className="text-2xl font-black text-[#5D0D18] mt-2 group-hover:scale-105 transition-transform font-mono">
                {kpi.value}
              </div>
              <div className="text-[10px] text-[#5D0D18]/70 font-semibold mt-1 truncate">{kpi.sub}</div>
            </div>
          );
        })}
      </div>

      {/* 4-Way Compliance Envelopes & Risk Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Risk Trend Chart (2 cols) */}
        <div className="lg:col-span-2 bg-[#FFFDF7] p-5 rounded-2xl border border-[#9FB2AC]/40 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-extrabold text-[#5D0D18] flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#5D0D18]" />
                Crane CRANE-MAX-101 Risk Index &amp; Telemetry Evaluation
              </h2>
              <p className="text-[11px] text-[#5D0D18]/70 font-semibold">Continuous evaluation against 4-way strictest legal boundaries</p>
            </div>
            <span className="text-xs text-[#FFF9EB] font-mono font-bold flex items-center gap-1 bg-[#5D0D18] px-3 py-1 rounded-xl shadow-sm">
              <TrendingUp className="w-3.5 h-3.5" /> 96.8% Compliance Rating
            </span>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={riskTrendData}>
                <defs>
                  <linearGradient id="riskGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#5D0D18" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#5D0D18" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#9FB2AC" opacity={0.3} />
                <XAxis dataKey="time" stroke="#5D0D18" fontSize={11} fontWeight="bold" />
                <YAxis stroke="#5D0D18" fontSize={11} fontWeight="bold" />
                <Tooltip
                  contentStyle={{ backgroundColor: '#FFFDF7', borderColor: '#5D0D18', color: '#5D0D18', borderRadius: '12px', fontSize: '12px', fontWeight: 'bold' }}
                />
                <Area type="monotone" dataKey="riskIndex" name="Crane Risk Score" stroke="#5D0D18" fillOpacity={1} fill="url(#riskGrad)" strokeWidth={3} />
                <Area type="monotone" dataKey="weight" name="Payload Weight (kg)" stroke="#9FB2AC" fillOpacity={0.2} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 4-Way Strictest Rule Matrix (1 col) */}
        <div className="bg-[#FFFDF7] p-5 rounded-2xl border border-[#9FB2AC]/40 shadow-sm flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-extrabold text-[#5D0D18] mb-1 flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#5D0D18]" /> 4-Way Strictest Rule Envelopes
            </h2>
            <p className="text-[11px] text-[#5D0D18]/70 font-semibold mb-4">Manufacturer vs Contract vs Insurance vs Government</p>

            <div className="space-y-2.5">
              {ruleEnvelopeData.map((re, idx) => (
                <div key={idx} className="p-3 bg-[#FFF9EB] rounded-xl border border-[#9FB2AC]/40 text-xs flex items-center justify-between">
                  <div>
                    <div className="font-extrabold text-[#5D0D18]">{re.source}</div>
                    <div className="text-[10px] text-[#5D0D18]/70 font-medium">{re.note}</div>
                  </div>
                  <div className="font-mono font-black text-[#5D0D18] text-right">
                    {re.limit}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 p-3 bg-[#5D0D18] text-[#FFF9EB] rounded-xl text-center text-xs font-mono font-bold shadow-sm">
            FINAL ENFORCED SAFE LIMIT: 10,000 KG
          </div>
        </div>
      </div>
    </div>
  );
};
