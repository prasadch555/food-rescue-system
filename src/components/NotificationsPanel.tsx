import React from 'react';
import { Bell, Check } from 'lucide-react';
import { AppNotification } from '../types/foodbridge';
import { markNotificationRead } from '../services/foodbridgeService';

interface NotificationsPanelProps {
  notifications: AppNotification[];
  onRefresh: () => void;
}

export const NotificationsPanel: React.FC<NotificationsPanelProps> = ({
  notifications,
  onRefresh,
}) => {
  const handleMarkRead = async (id: string) => {
    await markNotificationRead(id);
    onRefresh();
  };

  return (
    <div className="bg-white border border-[#1E2421]/10 rounded-xl overflow-hidden max-w-3xl">
      <div className="px-6 py-4 border-b border-[#1E2421]/10 flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-[#1E2421]">Notifications</h2>
          <p className="text-xs text-[#5A6560]">
            Real-time alerts for requests, pickup confirmations, approvals, and distributions.
          </p>
        </div>
        <span className="text-xs font-mono text-[#5A6560] tabular-nums">
          {notifications.filter((n) => !n.read).length} unread
        </span>
      </div>

      {notifications.length === 0 ? (
        <div className="p-10 text-center text-sm text-[#5A6560]">
          <Bell className="w-6 h-6 mx-auto mb-2 opacity-40" />
          No notifications yet.
        </div>
      ) : (
        <div className="divide-y divide-[#1E2421]/8">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`px-6 py-4 flex items-start justify-between gap-4 ${
                n.read ? 'bg-white' : 'bg-[#1B5E3F]/[0.03]'
              }`}
            >
              <div className="min-w-0">
                <p className="text-[11px] font-mono text-[#5A6560]">
                  {n.type} · {n.read ? 'Read' : 'Unread'}
                </p>
                <p className="text-sm font-semibold text-[#1E2421] mt-0.5">{n.title}</p>
                <p className="text-xs text-[#5A6560] mt-1 leading-relaxed">{n.message}</p>
              </div>
              {!n.read && (
                <button
                  type="button"
                  onClick={() => handleMarkRead(n.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#1E2421]/15 text-xs font-medium text-[#1E2421] hover:border-[#1B5E3F] shrink-0 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5 text-[#1B5E3F]" />
                  Mark read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
