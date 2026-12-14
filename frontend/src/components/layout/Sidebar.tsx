import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Activity,
  Bot,
  Box,
  BrainCircuit,
  CheckCircle,
  Factory,
  FileSpreadsheet,
  FileText,
  FlaskConical,
  GitBranch,
  Key,
  Lock,
  Map,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Truck,
  UploadCloud,
  Users,
} from 'lucide-react';

interface SidebarProps {
  onOpenUploadModal: () => void;
  onToggleAIDrawer: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ onOpenUploadModal, onToggleAIDrawer }) => {
  const sections = [
    {
      title: 'OPERATIONS',
      items: [
        { name: 'Factory Overview', path: '/', icon: Factory },
        { name: 'Live 3D Digital Twin', path: '/twin-3d', icon: Box },
        { name: 'Equipment Management', path: '/equipment', icon: Truck },
        { name: 'Live Telemetry', path: '/telemetry', icon: Activity },
        { name: 'Digital Asset Passport', path: '/passport', icon: ShieldCheck },
      ],
    },
    {
      title: 'INTELLIGENCE',
      items: [
        { name: 'Predictive Maintenance', path: '/predictive', icon: BrainCircuit },
        { name: 'Production Intelligence', path: '/production', icon: GitBranch },
        { name: 'Bottleneck Analysis', path: '/bottlenecks', icon: ShieldAlert },
        { name: 'What-If Simulation Lab', path: '/what-if', icon: FlaskConical },
        { name: 'Decision Recommendations', path: '/recommendations', icon: Sparkles },
        { name: 'Outcome Verification', path: '/verifications', icon: CheckCircle },
      ],
    },
    {
      title: 'GOVERNANCE',
      items: [
        { name: 'Contract Rules', path: '/clauses', icon: FileText },
        { name: 'Compliance Monitoring', path: '/compliance', icon: ShieldAlert },
        { name: 'Financial Adjudication', path: '/adjudication', icon: Lock },
        { name: 'Cryptographic Audit', path: '/audit-chain', icon: Key },
        { name: 'Operator Management', path: '/operators', icon: Users },
        { name: 'Reports', path: '/reports', icon: FileSpreadsheet },
        { name: 'Fleet GIS Map (Crane)', path: '/map', icon: Map },
      ],
    },
  ];

  return (
    <aside className="w-64 bg-[#FFFDF7] border-r border-[#9FB2AC]/40 flex flex-col h-screen sticky top-0 z-30 select-none shadow-md">
      {/* Brand Header */}
      <div className="p-4 bg-gradient-to-r from-[#5D0D18] to-[#320409] border-b border-[#7A1422] flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#FFF9EB] flex items-center justify-center shadow-md shrink-0">
          <Box className="w-6 h-6 text-[#5D0D18]" />
        </div>
        <div>
          <h1 className="font-black text-sm leading-tight text-[#FFF9EB] tracking-wider">TWINSENSE</h1>
          <p className="text-[10px] text-[#9FB2AC] font-semibold">Industrial Digital Twin &amp; AI</p>
        </div>
      </div>

      {/* Main Navigation Links */}
      <div className="flex-1 py-3 px-3 space-y-3 overflow-y-auto bg-[#FFF9EB]">
        {sections.map((section) => (
          <div key={section.title} className="space-y-1">
            <div className="px-3 pt-1 pb-0.5 text-[10px] font-extrabold text-[#5D0D18]/80 uppercase tracking-widest">
              {section.title}
            </div>
            {section.items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.path === '/'}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      isActive
                        ? 'bg-[#5D0D18] text-[#FFF9EB] shadow-md shadow-[#5D0D18]/20 border border-[#7A1422]'
                        : 'text-[#320409] hover:text-[#5D0D18] hover:bg-[#FFFDF7] border border-transparent hover:border-[#9FB2AC]/40'
                    }`
                  }
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{item.name}</span>
                </NavLink>
              );
            })}
          </div>
        ))}

        <div className="pt-2 space-y-1.5 border-t border-[#9FB2AC]/30">
          <button
            onClick={onToggleAIDrawer}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold text-[#FFF9EB] bg-gradient-to-r from-[#5D0D18] to-[#7A1422] hover:from-[#7A1422] hover:to-[#911B2B] border border-[#7A1422] transition-all shadow-md group"
          >
            <div className="flex items-center gap-2">
              <Bot className="w-4 h-4 text-[#FFF9EB] group-hover:scale-110 transition-transform" />
              <span>Grounded AI Assistant</span>
            </div>
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#FFF9EB] text-[#5D0D18] font-mono font-bold">LIVE</span>
          </button>

          <button
            onClick={onOpenUploadModal}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-[#320409] hover:text-[#5D0D18] hover:bg-[#FFFDF7] border border-[#9FB2AC]/30 hover:border-[#5D0D18]/40 transition-all"
          >
            <UploadCloud className="w-4 h-4 text-[#5D0D18]" />
            <span>Upload Contract PDF</span>
          </button>
        </div>
      </div>

      {/* Footer System Status */}
      <div className="p-3 border-t border-[#9FB2AC]/30 bg-[#FFFDF7]">
        <div className="flex items-center justify-between text-[11px] text-[#5D0D18] mb-0.5 font-semibold">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse"></span>
            TwinSense + CLAUSEGUARD
          </span>
          <span className="text-[10px] font-mono font-bold text-[#5D0D18]">ACTIVE</span>
        </div>
        <div className="text-[10px] text-[#5D0D18]/70 font-bold truncate">
          Line A (CNC→ASM→PKG) + Crane
        </div>
      </div>
    </aside>
  );
};
