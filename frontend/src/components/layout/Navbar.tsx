import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { 
  Bell, 
  Search, 
  UserCheck, 
  ShieldCheck,
  ChevronDown,
  MessageSquare,
  Send,
  X,
  CheckCircle2,
  ExternalLink,
  Smartphone
} from 'lucide-react';
import { NotificationPanel } from './NotificationPanel';

export const Navbar: React.FC = () => {
  const { user, role, setRole } = useAuth();
  const [showNotifications, setShowNotifications] = useState(false);
  const [showRoleDropdown, setShowRoleDropdown] = useState(false);
  const [showWhatsAppModal, setShowWhatsAppModal] = useState(false);
  const [whatsappPhone, setWhatsappPhone] = useState('+919363638758');
  const [callmebotKey, setCallmebotKey] = useState('');
  const [testSent, setTestSent] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('/api/settings/whatsapp')
      .then(res => res.json())
      .then(data => {
        if (data.phoneNumber) setWhatsappPhone(data.phoneNumber);
        if (data.apiKey) setCallmebotKey(data.apiKey);
      })
      .catch(console.error);
  }, []);

  const handleSaveWhatsApp = async (sendTest: boolean = false) => {
    setSaving(true);
    try {
      await fetch('/api/settings/whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phoneNumber: whatsappPhone, apiKey: callmebotKey, sendTest })
      });
      if (sendTest) {
        setTestSent(true);
        setTimeout(() => setTestSent(false), 5000);
      } else {
        setShowWhatsAppModal(false);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const sampleBreachMessage = `🚨 *CRANE COMPLIANCE BREACH ALERT* 🚨\n\n*Equipment ID:* CRANE-MAX-101 (Titan Heavy Duty Tower Crane #101)\n*Violation Type:* OVERLOAD BREACH\n*Severity:* CRITICAL\n*Measured Sensor Value:* 11,800 kg\n*Strictest Enforced Limit:* 10,000 kg (Rental Agreement Clause 4.1)\n*Operator:* Carlos Mendez\n*Governance Action:* Vendor Payment FROZEN Automatically\n*Timestamp:* ${new Date().toLocaleTimeString()}\n\n_AI-Powered Equipment Compliance & Risk Governance Platform_`;

  const directWhatsAppUrl = `https://wa.me/${whatsappPhone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(sampleBreachMessage)}`;
  const callMeBotActivationUrl = `https://wa.me/34644444542?text=I%20allow%20callmebot%20to%20send%20me%20messages`;

  const primaryRoles = [
    'Operations Supervisor',
    'Safety Officer',
    'Insurance Auditor',
    'Compliance Manager',
    'Finance Team',
    'Vendor',
    'System Administrator',
  ];

  return (
    <header className="h-14 bg-[#0f0f12]/95 backdrop-blur-md border-b border-zinc-800/80 px-6 flex items-center justify-between sticky top-0 z-20">
      <div className="text-xs font-mono text-zinc-400">
        TwinSense Industrial Control • Line A
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2.5">
        <button
          onClick={() => setShowWhatsAppModal(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium transition-colors"
        >
          <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
          <span className="hidden sm:inline">Alerts</span>
        </button>

        {/* Role Switcher Dropdown */}
        <div className="relative">
          <button
            onClick={() => setShowRoleDropdown(!showRoleDropdown)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-xs font-medium text-zinc-200 transition-colors"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-zinc-400" />
            <span>{role}</span>
            <ChevronDown className="w-3.5 h-3.5 text-zinc-500" />
          </button>

          {showRoleDropdown && (
            <div className="absolute right-0 mt-2 w-52 bg-[#121215] border border-zinc-800 rounded-xl shadow-2xl py-1.5 z-50">
              {primaryRoles.map((r) => (
                <button
                  key={r}
                  onClick={() => {
                    setRole(r);
                    setShowRoleDropdown(false);
                  }}
                  className={`w-full text-left px-3 py-1.5 text-xs flex items-center justify-between hover:bg-zinc-800 transition-colors ${
                    role === r ? 'text-white font-semibold bg-zinc-800' : 'text-zinc-400'
                  }`}
                >
                  <span>{r}</span>
                  {role === r && <UserCheck className="w-3.5 h-3.5 text-emerald-400" />}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Notifications */}
        <div className="relative">
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="relative p-2 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors"
          >
            <Bell className="w-4 h-4" />
            <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
          </button>
          {showNotifications && (
            <NotificationPanel onClose={() => setShowNotifications(false)} />
          )}
        </div>
      </div>

      {/* WhatsApp Modal Config - Streamlined so BOTH Option 1 and Option 2 fit on screen perfectly */}
      {showWhatsAppModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#FFFDF7] border-2 border-[#5D0D18] rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden text-[#2B0509]">
            {/* Header */}
            <div className="p-4 border-b border-[#7A1422] flex items-center justify-between bg-[#5D0D18] text-[#FFF9EB]">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-[#FFF9EB]" />
                <h2 className="text-sm font-black">WhatsApp Compliance Breach Dispatcher</h2>
              </div>
              <button onClick={() => setShowWhatsAppModal(false)} className="text-[#FFF9EB] p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4 bg-[#FFF9EB]">
              
              {/* TOP BIG OPTION 1: 1-Click WhatsApp Direct Alert */}
              <div className="p-3.5 bg-[#FFFDF7] rounded-2xl border-2 border-[#5D0D18] space-y-2 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-[#5D0D18] flex items-center gap-1.5">
                    <Smartphone className="w-4 h-4 text-[#5D0D18]" />
                    OPTION 1: 1-Click WhatsApp Warning Message
                  </span>
                  <span className="text-[9px] px-2 py-0.5 rounded bg-[#5D0D18] text-[#FFF9EB] font-mono font-bold">
                    INSTANT
                  </span>
                </div>
                <a
                  href={directWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 bg-[#5D0D18] hover:bg-[#7A1422] text-[#FFF9EB] font-black rounded-xl text-xs flex items-center justify-center gap-2 shadow-md transition-all"
                >
                  <MessageSquare className="w-4 h-4 text-[#FFF9EB]" /> Open Live Overload Warning in WhatsApp <ExternalLink className="w-3.5 h-3.5 text-[#FFF9EB]" />
                </a>
              </div>

              {/* BOTTOM OPTION 2: CallMeBot Free Background Push API */}
              <div className="p-3.5 bg-[#FFFDF7] rounded-2xl border border-[#9FB2AC]/40 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#5D0D18]">
                    OPTION 2: Automated Background Push (CallMeBot API)
                  </span>
                  <span className="text-[9px] text-[#5D0D18]/70 font-mono font-bold">FREE GATEWAY</span>
                </div>
                <p className="text-[11px] text-[#2B0509] font-medium leading-snug">
                  To receive background WhatsApp alerts automatically whenever a 5-second telemetry overload occurs:
                </p>

                <a
                  href={callMeBotActivationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2 bg-[#FFF9EB] hover:bg-[#FFFDF7] text-[#5D0D18] border border-[#5D0D18] font-bold rounded-xl text-xs flex items-center justify-center gap-1.5"
                >
                  Step 1: Click to Send Permission Message to CallMeBot <ExternalLink className="w-3.5 h-3.5 text-[#5D0D18]" />
                </a>

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <div>
                    <label className="text-[10px] font-bold text-[#5D0D18] block mb-1">Your WhatsApp Mobile Number</label>
                    <input
                      type="text"
                      value={whatsappPhone}
                      onChange={(e) => setWhatsappPhone(e.target.value)}
                      placeholder="e.g. +919363638758"
                      className="w-full px-3 py-1.5 bg-[#FFFDF7] border border-[#9FB2AC]/50 rounded-xl text-xs font-mono text-[#5D0D18] font-black focus:border-[#5D0D18] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-[#5D0D18] block mb-1">CallMeBot API Key</label>
                    <input
                      type="text"
                      value={callmebotKey}
                      onChange={(e) => setCallmebotKey(e.target.value)}
                      placeholder="Key from WhatsApp reply"
                      className="w-full px-3 py-1.5 bg-[#FFFDF7] border border-[#9FB2AC]/50 rounded-xl text-xs font-mono text-[#5D0D18] font-black focus:border-[#5D0D18] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {testSent && (
                <div className="p-2.5 bg-[#5D0D18] text-[#FFF9EB] rounded-xl text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#FFF9EB]" />
                  <span>Test Gateway Dispatch Sent to {whatsappPhone}!</span>
                </div>
              )}

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => handleSaveWhatsApp(true)}
                  disabled={saving}
                  className="px-3.5 py-1.5 bg-[#FFFDF7] border border-[#5D0D18] text-[#5D0D18] font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-sm"
                >
                  <Send className="w-3.5 h-3.5 text-[#5D0D18]" /> Test Server Gateway Dispatch
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveWhatsApp(false)}
                  disabled={saving}
                  className="px-4 py-1.5 bg-[#5D0D18] hover:bg-[#7A1422] text-[#FFF9EB] font-black rounded-xl text-xs shadow-md"
                >
                  Save Settings &amp; Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
