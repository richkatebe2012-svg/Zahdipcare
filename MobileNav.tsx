import React from 'react';
import { useAppContext } from '@/contexts/AppContext';
import type { ActiveView } from '@/types';
import {
  LayoutDashboard, Users, UserCog, Zap, Bell, User,
  Home, Volume2, Calendar, Activity, Headphones, Package
} from 'lucide-react';

const MobileNav: React.FC = () => {
  const { activeView, setActiveView, unreadCount, currentUser } = useAppContext();

  const isClient = currentUser?.role === 'client';
  const isAudiologist = currentUser?.role === 'audiology_technician';

  const staffNavItems: { id: ActiveView; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: 'Home', icon: <LayoutDashboard className="w-5 h-5" /> },
    ...(isAudiologist ? [
      { id: 'audiometer' as ActiveView, label: 'Audiometer', icon: <Headphones className="w-5 h-5" /> },
      { id: 'fittings' as ActiveView, label: 'Fitting', icon: <Package className="w-5 h-5" /> },
    ] : []),
    { id: 'clients', label: 'Clients', icon: <Users className="w-5 h-5" /> },
    ...(!isAudiologist ? [
      { id: 'staff' as ActiveView, label: 'Staff', icon: <UserCog className="w-5 h-5" /> },
    ] : []),
    { id: 'notifications', label: 'Alerts', icon: (
      <div className="relative">
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[8px] font-bold w-3.5 h-3.5 flex items-center justify-center rounded-full">
            {unreadCount}
          </span>
        )}
      </div>
    )},
  ];

  const clientNavItems: { id: ActiveView; label: string; icon: React.ReactNode }[] = [
    { id: 'client-dashboard', label: 'Home', icon: <Home className="w-5 h-5" /> },
    { id: 'self-test', label: 'Test', icon: <Volume2 className="w-5 h-5" /> },
    { id: 'my-appointments', label: 'Visits', icon: <Calendar className="w-5 h-5" /> },
    { id: 'my-records', label: 'Records', icon: <Activity className="w-5 h-5" /> },
    { id: 'notifications', label: 'Alerts', icon: (
      <div className="relative">
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[8px] font-bold w-3.5 h-3.5 flex items-center justify-center rounded-full">
            {unreadCount}
          </span>
        )}
      </div>
    )},
  ];

  const navItems = isClient ? clientNavItems : staffNavItems;

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 z-40 lg:hidden">
      <div className="flex items-center justify-around py-2 px-1">
        {navItems.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveView(item.id)}
              className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl transition-all min-w-0 ${
                isActive ? 'text-teal-600' : 'text-slate-400'
              }`}
            >
              {item.icon}
              <span className="text-[10px] font-medium truncate">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export default MobileNav;

