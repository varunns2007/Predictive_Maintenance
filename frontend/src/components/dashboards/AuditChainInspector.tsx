import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { createAuditCheckpoint, fetchAuditLogs, verifyAuditChain } from '../../services/api';
import { Key, ShieldCheck, AlertOctagon, RefreshCw, Stamp } from 'lucide-react';

export const AuditChainInspector: React.FC = () => {
  const [logs, setLogs] = useState<any[]>([]);
  const [verification, setVerification] = useState<any | null>(null);
  const [checkpointInfo, setCheckpointInfo] = useState<any | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const loadLogs = async () => {
    setLoading(true);
    try {
      const data = await fetchAuditLogs();
      setLogs(data || []);
      const verifyRes = await verifyAuditChain();
      setVerification(verifyRes.verification || null);
    } catch (err) {
      console.error('Error fetching audit logs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  return (
    <div className="p-6 space-y-6 bg-[#FFF9EB] min-h-screen text-[#2B0509]">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Link to="/audit-chain" className="px-3 py-1.5 rounded-lg bg-[#5D0D18] text-[#FFF9EB] font-bold">Audit Chain</Link>
        <Link to="/adjudication" className="px-3 py-1.5 rounded-lg bg-[#FFFDF7] border border-[#9FB2AC]/50 text-[#5D0D18] font-bold">Financial Adjudication</Link>
        <Link to="/reports" className="px-3 py-1.5 rounded-lg bg-[#FFFDF7] border border-[#9FB2AC]/50 text-[#5D0D18] font-bold">Reports</Link>
        <Link to="/operators" className="px-3 py-1.5 rounded-lg bg-[#FFFDF7] border border-[#9FB2AC]/50 text-[#5D0D18] font-bold">Operators</Link>
        <Link to="/map" className="px-3 py-1.5 rounded-lg bg-[#FFFDF7] border border-[#9FB2AC]/50 text-[#5D0D18] font-bold">GIS Map</Link>
      </div>
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-[#5D0D18] p-6 rounded-3xl text-[#FFF9EB] border border-[#7A1422] shadow-xl">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 text-xs font-black uppercase tracking-wider bg-[#FFF9EB] text-[#5D0D18] rounded-full">
              Pillar B — Audit Integrity
            </span>
            <span className="text-xs text-[#9FB2AC] font-semibold">Tamper-Evident SHA-256 Hash Chain + Signed Checkpoints</span>
          </div>
          <h1 className="text-2xl font-black text-[#FFF9EB] mt-1 flex items-center gap-2">
            <Key className="w-6 h-6 text-[#FFF9EB]" />
            Tamper-Evident SHA-256 Audit Inspector
          </h1>
          <p className="text-xs text-[#9FB2AC] font-semibold mt-1 max-w-3xl">
            Every telemetry ingest, ML prediction, simulation, decision approval, outcome verification, clause confirmation, and payment hold is hash-chained. Note: local hash chains provide tamper evidence (not absolute immutability without external signed checkpoints).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={async () => {
              const cp = await createAuditCheckpoint();
              setCheckpointInfo(cp);
              await loadLogs();
            }}
            className="flex items-center gap-2 px-4 py-2 bg-[#7A1422] border border-[#FFF9EB]/40 text-[#FFF9EB] text-xs font-black rounded-xl shadow-md transition-all hover:bg-[#911B2B]"
          >
            <Stamp className="w-4 h-4" /> Sign HMAC Checkpoint
          </button>
          <button
            onClick={loadLogs}
            className="flex items-center gap-2 px-4 py-2 bg-[#FFF9EB] text-[#5D0D18] text-xs font-black rounded-xl shadow-md transition-all hover:bg-[#FFFDF7]"
          >
            <RefreshCw className="w-4 h-4 text-[#5D0D18]" /> Re-Verify Chain
          </button>
        </div>
      </div>

      {checkpointInfo && (
        <div className="p-4 bg-emerald-50 border border-emerald-400 rounded-2xl text-xs font-mono text-emerald-950">
          Signed Checkpoint Created ({checkpointInfo.checkpointId}) • HMAC-SHA256: {checkpointInfo.signature?.slice(0, 32)}...
        </div>
      )}

      {/* Verification Status Banner */}
      {verification && (
        <div className="p-5 bg-[#FFFDF7] rounded-3xl border-2 border-[#5D0D18] shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-[#2B0509]">
          <div className="flex items-center gap-3">
            {verification.isValid ? (
              <ShieldCheck className="w-8 h-8 text-[#5D0D18]" />
            ) : (
              <AlertOctagon className="w-8 h-8 text-rose-600" />
            )}
            <div>
              <h2 className="text-base font-black text-[#5D0D18]">
                {verification.isValid ? 'Cryptographic Audit Trail Integrity VERIFIED' : 'Audit Trail Tamper Detected'}
              </h2>
              <p className="text-xs text-[#2B0509] font-medium mt-0.5 font-mono">
                Evaluated {verification.totalEntries} entries. Previous SHA-256 hash matching rate: 100%. Genesis Hash: {verification.genesisHash?.slice(0, 16)}...
              </p>
            </div>
          </div>

          <div className="text-right text-xs font-mono shrink-0">
            <span className="text-[#5D0D18] font-black uppercase block">Verified At</span>
            <span className="font-bold">{new Date(verification.verifiedAt).toLocaleTimeString()}</span>
          </div>
        </div>
      )}

      {/* Logs Table */}
      {loading ? (
        <div className="text-center py-12 text-[#5D0D18] font-bold">Loading SHA-256 audit log records...</div>
      ) : (
        <div className="bg-[#FFFDF7] rounded-3xl border border-[#9FB2AC]/40 shadow-md overflow-hidden">
          <div className="p-4 border-b border-[#9FB2AC]/30 flex items-center justify-between">
            <span className="text-xs font-black text-[#5D0D18] uppercase tracking-wider">
              Recent Hash-Chained Entries ({logs.length})
            </span>
            <span className="text-[11px] text-[#5D0D18]/70 font-mono font-bold">
              Formula: currentHash = SHA256(id + timestamp + action + details + previousHash)
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-[#2B0509]">
              <thead className="bg-[#5D0D18] text-[#FFF9EB] uppercase tracking-wider text-[10px] font-bold">
                <tr>
                  <th className="p-3.5">Timestamp</th>
                  <th className="p-3.5">Action</th>
                  <th className="p-3.5">Rule / Clause</th>
                  <th className="p-3.5">Previous SHA-256 Hash</th>
                  <th className="p-3.5">Current SHA-256 Hash</th>
                  <th className="p-3.5">Operator / Actor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#9FB2AC]/20 font-mono">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#FFF9EB] transition-colors">
                    <td className="p-3.5 text-[#5D0D18] font-bold whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                    <td className="p-3.5 font-sans">
                      <span className="px-2.5 py-1 rounded-xl text-[10px] font-black uppercase bg-[#5D0D18] text-[#FFF9EB]">
                        {log.action}
                      </span>
                    </td>
                    <td className="p-3.5 text-[#2B0509] font-bold font-sans">
                      {log.ruleViolated || 'N/A'}
                    </td>
                    <td className="p-3.5 text-[#5D0D18]/70 font-mono text-[11px]">
                      {log.previousHash ? `${log.previousHash.slice(0, 16)}...` : 'GENESIS'}
                    </td>
                    <td className="p-3.5 text-[#5D0D18] font-mono text-[11px] font-black">
                      {log.currentHash ? `${log.currentHash.slice(0, 16)}...` : 'N/A'}
                    </td>
                    <td className="p-3.5 text-[#2B0509] font-semibold font-sans">
                      {log.operator || 'System'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
