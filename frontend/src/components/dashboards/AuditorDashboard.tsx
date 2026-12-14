import React, { useEffect, useState } from 'react';
import { fetchAuditLogs, fetchReports, generateReport } from '../../services/api';
import { AuditLog } from '../../types';
import { 
  FileText, 
  Clock, 
  Download, 
  Plus, 
  FileCheck
} from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';

export const AuditorDashboard: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);

  const loadAuditorData = () => {
    Promise.all([fetchAuditLogs(), fetchReports()])
      .then(([logsData, reportsData]) => {
        setLogs(logsData || []);
        setReports(reportsData || []);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadAuditorData();
  }, []);

  const handleGenerateReport = async () => {
    setIsGenerating(true);
    try {
      await generateReport({
        title: `Insurance Compliance & Regulatory Audit - ${new Date().toLocaleDateString()}`,
        type: 'Insurance Audit',
        generatedBy: 'Elena Rostova (Insurance Auditor)',
      });
      loadAuditorData();
    } catch (err) {
      console.error(err);
    } finally {
      setIsGenerating(false);
    }
  };

  const timeSeriesSample = [
    { time: '10:00', weight: 8200, temp: 3.5, vibration: 1.5 },
    { time: '10:05', weight: 8500, temp: 3.8, vibration: 1.8 },
    { time: '10:10', weight: 11800, temp: 11.2, vibration: 5.8 },
    { time: '10:15', weight: 9100, temp: 4.2, vibration: 2.1 },
    { time: '10:20', weight: 8400, temp: 3.6, vibration: 1.6 },
  ];

  return (
    <div className="p-6 space-y-6 bg-[#FFF9EB] min-h-screen text-[#2B0509]">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-[#5D0D18] p-6 rounded-3xl text-[#FFF9EB] border border-[#7A1422] shadow-xl">
        <div>
          <h1 className="text-xl font-black text-[#FFF9EB] flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#FFF9EB]" />
            Insurance Auditor &amp; Forensic Incident Replay Hub
          </h1>
          <p className="text-xs text-[#9FB2AC] mt-1 font-semibold">
            Immutable append-only audit trail logging all sensor breaches, extracted clauses, risk evaluations, and payment holds.
          </p>
        </div>

        <button
          onClick={handleGenerateReport}
          disabled={isGenerating}
          className="flex items-center gap-2 px-4 py-2 bg-[#FFF9EB] text-[#5D0D18] text-xs font-black rounded-xl shadow-md transition-all hover:bg-[#FFFDF7]"
        >
          <Plus className="w-4 h-4 text-[#5D0D18]" /> {isGenerating ? 'Generating PDF Report...' : 'Generate Insurance Audit PDF'}
        </button>
      </div>

      {/* Sensor Trend Replay Graph */}
      <div className="bg-[#FFFDF7] p-5 rounded-2xl border border-[#9FB2AC]/40 shadow-sm">
        <h2 className="text-sm font-extrabold text-[#5D0D18] mb-1">Forensic Sensor Breach Incident Timeline Replay</h2>
        <p className="text-[11px] text-[#5D0D18]/70 font-semibold mb-4">Granular telemetry curve during Overload &amp; Cold Chain Failure threshold breach</p>
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={timeSeriesSample}>
              <CartesianGrid strokeDasharray="3 3" stroke="#9FB2AC" opacity={0.3} />
              <XAxis dataKey="time" stroke="#5D0D18" fontSize={11} fontWeight="bold" />
              <YAxis stroke="#5D0D18" fontSize={11} fontWeight="bold" />
              <Tooltip contentStyle={{ backgroundColor: '#FFFDF7', borderColor: '#5D0D18', color: '#5D0D18', fontSize: '12px', fontWeight: 'bold' }} />
              <Line type="monotone" dataKey="weight" name="Payload Weight (kg)" stroke="#5D0D18" strokeWidth={3} />
              <Line type="monotone" dataKey="temp" name="Temperature (°C)" stroke="#9FB2AC" strokeWidth={2} />
              <Line type="monotone" dataKey="vibration" name="Vibration (mm/s)" stroke="#7A1422" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Generated Reports & Immutable Audit Logs Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Audit Log Timeline (2 cols) */}
        <div className="lg:col-span-2 bg-[#FFFDF7] rounded-2xl border border-[#9FB2AC]/40 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-[#9FB2AC]/30 bg-[#FFF9EB]">
            <h2 className="text-sm font-extrabold text-[#5D0D18] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#5D0D18]" /> Immutable Event Audit Log Trail
            </h2>
          </div>
          <div className="max-h-96 overflow-y-auto divide-y divide-[#9FB2AC]/20">
            {logs.map((log) => (
              <div key={log.id} className="p-3.5 hover:bg-[#FFF9EB] transition-colors flex items-start justify-between text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-black text-[#5D0D18]">{log.action}</span>
                    {log.ruleViolated && (
                      <span className="text-[10px] px-2 py-0.5 rounded-lg bg-[#5D0D18] text-[#FFF9EB] font-bold">
                        {log.ruleViolated}
                      </span>
                    )}
                  </div>
                  <div className="text-[#5D0D18] text-[11px] mt-1 font-semibold">
                    Asset: <strong className="text-[#5D0D18] font-black">{log.equipment?.equipmentId || 'EQ-101'}</strong> | Value: <span className="font-mono text-[#5D0D18] font-bold">{log.sensorValue || 'N/A'}</span>
                  </div>
                  <div className="text-[10px] text-[#5D0D18]/70 mt-0.5 font-medium">
                    Operator: {log.operator || 'System'} | Location: {log.location || 'Chennai Port'}
                  </div>
                </div>
                <div className="text-[10px] font-mono font-bold text-[#5D0D18]">
                  {new Date(log.timestamp).toLocaleTimeString()}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Insurance Reports Column (1 col) */}
        <div className="bg-[#FFFDF7] rounded-2xl border border-[#9FB2AC]/40 shadow-sm p-4 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-extrabold text-[#5D0D18] mb-3 flex items-center gap-2">
              <FileCheck className="w-4 h-4 text-[#5D0D18]" /> Compliance Audit Reports
            </h2>
            <div className="space-y-3">
              {reports.map((rep) => (
                <div key={rep.id} className="p-3 bg-[#FFF9EB] rounded-xl border border-[#9FB2AC]/40 space-y-1.5 shadow-xs">
                  <div className="text-xs font-black text-[#5D0D18] truncate">{rep.title}</div>
                  <div className="text-[11px] text-[#2B0509] font-medium line-clamp-2">{rep.summary}</div>
                  <div className="flex items-center justify-between text-[10px] pt-1.5 border-t border-[#9FB2AC]/30 text-[#5D0D18] font-mono font-bold">
                    <span>{new Date(rep.createdAt).toLocaleDateString()}</span>
                    <span className="text-[#5D0D18] flex items-center gap-1"><Download className="w-3 h-3 text-[#5D0D18]" /> PDF Export</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
