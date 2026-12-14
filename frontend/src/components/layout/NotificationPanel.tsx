import React, { useEffect, useState } from 'react';
import { fetchNotifications } from '../../services/api';
import { NotificationItem } from '../../types';
import { Bell, AlertTriangle, Info, X } from 'lucide-react';

export const NotificationPanel: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchNotifications()
      .then(setNotifications)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="absolute right-0 mt-2 w-80 bg-[#FFFDF7] border border-[#9FB2AC]/50 rounded-2xl shadow-2xl z-50 overflow-hidden text-[#2B0509]">
      <div className="p-3 border-b border-[#9FB2AC]/30 flex items-center justify-between bg-[#5D0D18] text-[#FFF9EB]">
        <div className="flex items-center gap-2 text-xs font-bold">
          <Bell className="w-4 h-4 text-[#FFF9EB]" />
          <span>Real-time Compliance Alerts</span>
        </div>
        <button onClick={onClose} className="text-[#FFF9EB] hover:opacity-80 p-1">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="max-h-80 overflow-y-auto divide-y divide-[#9FB2AC]/20">
        {loading ? (
          <div className="p-4 text-center text-xs text-[#5D0D18]">Loading alerts...</div>
        ) : notifications.length === 0 ? (
          <div className="p-4 text-center text-xs text-[#5D0D18]">No active notifications</div>
        ) : (
          notifications.map((item) => (
            <div key={item.id} className="p-3 hover:bg-[#FFF9EB] transition-colors flex gap-3 items-start">
              {item.type === 'danger' ? (
                <AlertTriangle className="w-4 h-4 text-[#5D0D18] shrink-0 mt-0.5" />
              ) : item.type === 'warning' ? (
                <AlertTriangle className="w-4 h-4 text-[#7A1422] shrink-0 mt-0.5" />
              ) : (
                <Info className="w-4 h-4 text-[#5D0D18] shrink-0 mt-0.5" />
              )}
              <div>
                <div className="text-xs font-bold text-[#5D0D18]">{item.title}</div>
                <div className="text-[11px] text-[#2B0509] mt-0.5 leading-snug font-medium">{item.message}</div>
                <div className="text-[9px] text-[#5D0D18]/60 mt-1 font-mono">{new Date(item.createdAt).toLocaleTimeString()}</div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
