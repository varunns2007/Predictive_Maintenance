import React from 'react';
import { NavLink } from 'react-router-dom';
import { 
  FileText, 
  ShieldCheck, 
  Lock, 
  Key, 
  Map, 
  ShieldAlert, 
  DollarSign, 
  Truck, 
  Bot, 
  UploadCloud,
  Activity,
  User,
  LayoutDashboard
} from 'lucide-react';

interface SidebarProps {
  onOpenUploadModal: () => void;
  onToggleAIDrawer: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ onOpenUploadModal, onToggleAIDrawer }) => {
  const navItems = [
    { name: 'Pillar A: Clause Rules (HITL)', path: '/clauses', icon: FileText },
    { name: 'Pillar B: Adjudication Workspace', path: '/adjudication', icon: Lock },
    { name: 'Pillar B: SHA-256 Audit Chain', path: '/audit-chain', icon: Key },
    { name: 'Telemetry & Breach Engine', path: '/compliance', icon: ShieldAlert },
    { name: 'Fleet GIS Location Map', path: '/map', icon: Map },
    { name: 'Digital Asset Passport', path: '/passport', icon: ShieldCheck },
    { name: 'Executive Overview', path: '/', icon: LayoutDashboard },
  ];

  return (
    <aside className="w-64 bg-[#FFFDF7] border-r border-[#9FB2AC]/40 flex flex-col h-screen sticky top-0 z-30 select-none shadow-md">
      {/* Brand Header */}
      <div className="p-5 bg-gradient-to-r from-[#5D0D18] to-[#320409] border-b border-[#7A1422] flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#FFF9EB] flex items-center justify-center shadow-md shrink-0">
          <Activity className="w-6 h-6 text-[#5D0D18]" />
        </div>
        <div>
          <h1 className="font-black text-sm leading-tight text-[#FFF9EB] tracking-wider">CLAUSEGUARD</h1>
          <p className="text-[10px] text-[#9FB2AC] font-semibold">Contract &amp; Financial Enforcement</p>
        </div>
      </div>

      {/* Main Navigation Links */}
      <div className="flex-1 py-4 px-3 space-y-1 overflow-y-auto bg-[#FFF9EB]">
        <div className="px-3 py-2 text-[10px] font-extrabold text-[#5D0D18] uppercase tracking-widest">
          Core Enforcement Loop
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                  isActive
                    ? 'bg-[#5D0D18] text-[#FFF9EB] shadow-md shadow-[#5D0D18]/20 border border-[#7A1422]'
                    : 'text-[#320409] hover:text-[#5D0D18] hover:bg-[#FFFDF7] border border-transparent hover:border-[#9FB2AC]/40'
                }`
              }
            >
              <Icon className="w-4 h-4" />
              <span>{item.name}</span>
            </NavLink>
          );
        })}

        <div className="pt-4 px-3 py-2 text-[10px] font-extrabold text-[#5D0D18] uppercase tracking-widest">
          AI &amp; Contract Parser
        </div>

        <button
          onClick={onToggleAIDrawer}
          className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold text-[#FFF9EB] bg-gradient-to-r from-[#5D0D18] to-[#7A1422] hover:from-[#7A1422] hover:to-[#911B2B] border border-[#7A1422] transition-all shadow-md group"
        >
          <div className="flex items-center gap-2.5">
            <Bot className="w-4 h-4 text-[#FFF9EB] group-hover:scale-110 transition-transform" />
            <span>Grounded AI Assistant</span>
          </div>
          <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#FFF9EB] text-[#5D0D18] font-mono font-bold">RAG</span>
        </button>

        <button
          onClick={onOpenUploadModal}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-[#320409] hover:text-[#5D0D18] hover:bg-[#FFFDF7] border border-[#9FB2AC]/30 hover:border-[#5D0D18]/40 transition-all"
        >
          <UploadCloud className="w-4 h-4 text-[#5D0D18]" />
          <span>Upload Contract PDF</span>
        </button>
      </div>

      {/* Footer System Status */}
      <div className="p-4 border-t border-[#9FB2AC]/30 bg-[#FFFDF7]">
        <div className="flex items-center justify-between text-xs text-[#5D0D18] mb-1 font-semibold">
          <span className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#5D0D18] animate-pulse"></span>
            SHA-256 Audit Trail
          </span>
          <span className="text-[11px] font-mono font-bold text-[#5D0D18]">ACTIVE</span>
        </div>
        <div className="text-[10px] text-[#5D0D18]/70 font-bold truncate">
          Asset CRANE-MAX-101 Enforced
        </div>
      </div>
    </aside>
  );
};

