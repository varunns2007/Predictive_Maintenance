import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Activity,
  Bot,
  Box,
  BrainCircuit,
  Factory,
  FlaskConical,
  GitBranch,
  Key,
  ShieldCheck,
  Sparkles,
  Truck,
} from 'lucide-react';

interface SidebarProps {
  onOpenUploadModal: () => void;
  onToggleAIDrawer: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ onToggleAIDrawer }) => {
  const sections = [
    {
      title: 'OPERATIONS',
      items: [
        { name: 'Factory Overview', path: '/', icon: Factory },
        { name: '3D Digital Twin', path: '/twin-3d', icon: Box },
        { name: 'Live Telemetry', path: '/telemetry', icon: Activity },
        { name: 'Equipment & Passport', path: '/equipment', icon: Truck },
      ],
    },
    {
      title: 'INTELLIGENCE',
      items: [
        { name: 'Predictive Maintenance', path: '/predictive', icon: BrainCircuit },
        { name: 'Bottleneck Analysis', path: '/production', icon: GitBranch },
        { name: 'What-If Simulation', path: '/what-if', icon: FlaskConical },
        { name: 'Decisions & Verification', path: '/recommendations', icon: Sparkles },
      ],
    },
    {
      title: 'GOVERNANCE',
      items: [
        { name: 'Rules & Compliance', path: '/clauses', icon: ShieldCheck },
        { name: 'Adjudication & Audit', path: '/audit-chain', icon: Key },
      ],
    },
  ];

  return (
    <aside className="w-60 bg-[#0f0f12] border-r border-zinc-800/80 flex flex-col h-screen sticky top-0 z-30 select-none">
      {/* Minimal Brand Header */}
      <div className="p-4 border-b border-zinc-800/80 flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-zinc-100 flex items-center justify-center shrink-0">
          <Box className="w-4 h-4 text-zinc-950" />
        </div>
        <div>
          <h1 className="font-bold text-sm text-white tracking-tight">TwinSense</h1>
          <p className="text-[11px] text-zinc-400">Digital Twin &amp; PdM</p>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex-1 py-4 px-3 space-y-5 overflow-y-auto">
        {sections.map((section) => (
          <div key={section.title} className="space-y-1">
            <div className="px-2.5 pb-1 text-[10px] font-semibold text-zinc-500 uppercase tracking-wider">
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
                    `flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                      isActive
                        ? 'bg-zinc-800 text-white'
                        : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.name}</span>
                </NavLink>
              );
            })}
          </div>
        ))}
      </div>

      {/* Compact AI Assistant Trigger */}
      <div className="p-3 border-t border-zinc-800/80">
        <button
          onClick={onToggleAIDrawer}
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-zinc-950 bg-zinc-100 hover:bg-white transition-colors"
        >
          <span className="flex items-center gap-2">
            <Bot className="w-4 h-4" />
            AI Assistant
          </span>
          <span className="text-[10px] font-mono text-zinc-600">LIVE</span>
        </button>
      </div>
    </aside>
  );
};
