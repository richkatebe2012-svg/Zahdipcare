import React from 'react';
import { useAppContext } from '@/contexts/AppContext';
import { Bell, Check, CheckCheck, Clock, Info, AlertTriangle, UserPlus } from 'lucide-react';

const NotificationsView: React.FC = () => {
  const { notifications, markNotificationRead } = useAppContext();

  const getIcon = (type?: string) => {
    switch (type) {
      case 'warning': return <AlertTriangle className="w-5 h-5 text-amber-500" />;
      case 'success': return <Check className="w-5 h-5 text-green-500" />;
      case 'user': return <UserPlus className="w-5 h-5 text-blue-500" />;
      default: return <Info className="w-5 h-5 text-teal-500" />;
    }
  };

  const markAllRead = () => {
    notifications.forEach(n => {
      if (!n.is_read) markNotificationRead(n.id);
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Notifications</h2>
          <p className="text-slate-500 text-sm">{notifications.filter(n => !n.is_read).length} unread notifications</p>
        </div>
        {notifications.some(n => !n.is_read) && (
          <button onClick={markAllRead}
            className="flex items-center gap-2 text-teal-600 hover:bg-teal-50 px-4 py-2 rounded-xl transition-colors text-sm font-medium">
            <CheckCheck className="w-4 h-4" /> Mark All Read
          </button>
        )}
      </div>

      <div className="space-y-2">
        {notifications.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
            <Bell className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500">No notifications yet</p>
          </div>
        ) : (
          notifications.map((notification) => (
            <div
              key={notification.id}
              onClick={() => !notification.is_read && markNotificationRead(notification.id)}
              className={`bg-white rounded-xl border p-4 flex items-start gap-4 transition-all cursor-pointer ${
                notification.is_read
                  ? 'border-slate-100 opacity-70'
                  : 'border-teal-200 bg-teal-50/30 hover:bg-teal-50/50'
              }`}
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                notification.is_read ? 'bg-slate-100' : 'bg-teal-100'
              }`}>
                {getIcon(notification.type)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <h4 className={`text-sm font-semibold ${notification.is_read ? 'text-slate-600' : 'text-slate-900'}`}>
                    {notification.title}
                  </h4>
                  {!notification.is_read && (
                    <div className="w-2.5 h-2.5 rounded-full bg-teal-500 flex-shrink-0 mt-1" />
                  )}
                </div>
                <p className="text-sm text-slate-500 mt-0.5">{notification.message}</p>
                <div className="flex items-center gap-1 mt-2 text-xs text-slate-400">
                  <Clock className="w-3 h-3" />
                  {new Date(notification.created_at).toLocaleString()}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default NotificationsView;
