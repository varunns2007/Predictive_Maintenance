import React, { useEffect, useState } from 'react';
import { fetchPassport } from '../../services/api';
import { Equipment } from '../../types';
import { 
  ShieldCheck, 
  FileText, 
  Clock, 
  Award, 
  CheckCircle2, 
  AlertTriangle,
  Building2,
  Calendar,
  Layers
} from 'lucide-react';

export const DigitalPassportView: React.FC = () => {
  const [selectedAsset, setSelectedAsset] = useState<string>('ASM-001');
  const [passport, setPassport] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetchPassport(selectedAsset)
      .then(setPassport)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [selectedAsset]);

  if (loading) {
    return <div className="p-8 text-center text-[#5D0D18] font-bold">Loading Digital Equipment Passport...</div>;
  }

  const loadChart = passport?.loadChartJson ? JSON.parse(passport.loadChartJson) : [];
  const certificates = passport?.certificatesJson ? JSON.parse(passport.certificatesJson) : [];

  return (
    <div className="p-6 space-y-6 bg-[#FFF9EB] min-h-screen text-[#2B0509]">
      {/* Header Badge */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-[#5D0D18] p-6 rounded-3xl text-[#FFF9EB] shadow-xl border border-[#7A1422]">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <ShieldCheck className="w-5 h-5 text-[#FFF9EB]" />
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#9FB2AC]">Permanent Digital Identity</span>
          </div>
          <h1 className="text-2xl font-black text-[#FFF9EB] font-mono">
            {passport?.passportId || 'PASSPORT-CRANE-2026-MAX101'}
          </h1>
          <p className="text-xs text-[#9FB2AC] mt-1 font-semibold">
            Immutable Equipment Passport for {passport?.name} (Liebherr 280 EC-H 12 Litronic).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedAsset}
            onChange={(e) => setSelectedAsset(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#FFF9EB] text-[#5D0D18] text-xs font-black border border-[#9FB2AC]"
          >
            <option value="ASM-001">ASM-001 (Robotic Assembly)</option>
            <option value="CNC-001">CNC-001 (CNC Machining)</option>
            <option value="PKG-001">PKG-001 (Packaging)</option>
            <option value="CRANE-MAX-101">CRANE-MAX-101 (Tower Crane)</option>
          </select>
          <div className="bg-[#FFF9EB] px-4 py-2 rounded-2xl text-right shadow-md border border-[#9FB2AC]/40">
            <div className="text-[10px] text-[#5D0D18] font-extrabold uppercase">Lifetime Compliance Rating</div>
            <div className="text-2xl font-black text-[#5D0D18] font-mono">
              {passport?.complianceScore?.toFixed(1) || '96.8'}%
            </div>
          </div>
        </div>
      </div>

      {/* Main Specs Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Specifications & Load Chart (2 cols) */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-[#FFFDF7] p-5 rounded-2xl border border-[#9FB2AC]/40 shadow-sm space-y-4">
            <h2 className="text-sm font-black text-[#5D0D18] uppercase tracking-wider flex items-center gap-2 border-b border-[#9FB2AC]/30 pb-2">
              <Layers className="w-4 h-4 text-[#5D0D18]" /> Manufacturer Specifications &amp; Structural Limits
            </h2>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
              <div>
                <span className="text-[#5D0D18]/70 font-semibold block">Manufacturer:</span>
                <span className="font-bold text-[#5D0D18]">{passport?.manufacturer}</span>
              </div>
              <div>
                <span className="text-[#5D0D18]/70 font-semibold block">Model &amp; Year:</span>
                <span className="font-bold text-[#5D0D18]">{passport?.model} ({passport?.manufactureYear})</span>
              </div>
              <div>
                <span className="text-[#5D0D18]/70 font-semibold block">Boom Length:</span>
                <span className="font-bold font-mono text-[#5D0D18]">{passport?.boomLength} meters</span>
              </div>
              <div>
                <span className="text-[#5D0D18]/70 font-semibold block">Max Safe Load:</span>
                <span className="font-black font-mono text-[#5D0D18]">{passport?.maxLoadLimit?.toLocaleString()} kg</span>
              </div>
            </div>

            {/* Load Chart Curve Table */}
            <div className="pt-2">
              <div className="text-xs font-extrabold text-[#5D0D18] mb-2">Manufacturer Load Chart Envelope (Radius vs Capacity)</div>
              <div className="grid grid-cols-5 gap-2 text-center text-xs font-mono">
                {loadChart.map((lc: any, idx: number) => (
                  <div key={idx} className="bg-[#FFF9EB] p-2.5 rounded-xl border border-[#9FB2AC]/40">
                    <div className="text-[10px] text-[#5D0D18]/70 font-bold">{lc.radiusMeters}m Radius</div>
                    <div className="font-black text-[#5D0D18] mt-1">{lc.maxCapacityKg.toLocaleString()}kg</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Active Contract & Insurance Policies */}
          <div className="bg-[#FFFDF7] p-5 rounded-2xl border border-[#9FB2AC]/40 shadow-sm space-y-3">
            <h2 className="text-sm font-black text-[#5D0D18] uppercase tracking-wider border-b border-[#9FB2AC]/30 pb-2">
              Active Legal Charter &amp; Underwriting Policies
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="bg-[#FFF9EB] p-3.5 rounded-xl border border-[#9FB2AC]/40 space-y-1">
                <div className="font-extrabold text-[#5D0D18] flex items-center justify-between">
                  <span>Rental Charter Contract</span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-[#5D0D18] text-[#FFF9EB] font-mono">ACTIVE</span>
                </div>
                <div className="font-mono text-[#5D0D18] font-bold">{passport?.contracts[0]?.contractNumber}</div>
                <div className="text-[11px] text-[#2B0509] font-medium">{passport?.contracts[0]?.title}</div>
              </div>

              <div className="bg-[#FFF9EB] p-3.5 rounded-xl border border-[#9FB2AC]/40 space-y-1">
                <div className="font-extrabold text-[#5D0D18] flex items-center justify-between">
                  <span>Insurance Underwriting Policy</span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-[#5D0D18] text-[#FFF9EB] font-mono">COVERED</span>
                </div>
                <div className="font-mono text-[#5D0D18] font-bold">{passport?.insurancePolicies[0]?.policyNumber}</div>
                <div className="text-[11px] text-[#2B0509] font-medium">{passport?.insurancePolicies[0]?.insurer} ($10,000,000 Limit)</div>
              </div>
            </div>
          </div>
        </div>

        {/* Certificates & Inspection History (1 col) */}
        <div className="space-y-6">
          <div className="bg-[#FFFDF7] p-5 rounded-2xl border border-[#9FB2AC]/40 shadow-sm space-y-4">
            <h2 className="text-sm font-black text-[#5D0D18] uppercase tracking-wider flex items-center gap-2 border-b border-[#9FB2AC]/30 pb-2">
              <Award className="w-4 h-4 text-[#5D0D18]" /> Safety Certificates
            </h2>

            <div className="space-y-2.5">
              {certificates.map((cert: any, i: number) => (
                <div key={i} className="bg-[#FFF9EB] p-3 rounded-xl border border-[#9FB2AC]/40 text-xs space-y-1">
                  <div className="font-black text-[#5D0D18] flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#5D0D18]" /> {cert.name}
                  </div>
                  <div className="text-[11px] text-[#5D0D18]/80 font-medium">Issuer: {cert.issuer}</div>
                  <div className="text-[10px] text-[#5D0D18] font-mono font-bold">Valid Until: {cert.validUntil}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[#FFFDF7] p-5 rounded-2xl border border-[#9FB2AC]/40 shadow-sm space-y-3">
            <h2 className="text-sm font-black text-[#5D0D18] uppercase tracking-wider border-b border-[#9FB2AC]/30 pb-2">
              Assigned Master Operator
            </h2>
            <div className="text-xs space-y-1">
              <div className="font-black text-[#5D0D18] text-sm">{passport?.operator?.name}</div>
              <div className="text-[11px] text-[#5D0D18]/80 font-bold">Certification: {passport?.operator?.certification}</div>
              <div className="text-[11px] font-mono text-[#5D0D18] font-bold">Badge ID: {passport?.operator?.badgeId}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
