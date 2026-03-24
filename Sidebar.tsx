import React from 'react';
import { useAppContext } from '@/contexts/AppContext';
import { useLogoContext } from '@/contexts/LogoContext';
import type { ActiveView, UserRole } from '@/types';
import {
  LayoutDashboard, Users, UserCog, Calendar, DollarSign, FileText,
  Building2, Settings, Hand, Bell, LogOut, ChevronLeft, ChevronRight,
  Ear, Volume2, Home, Activity, ClipboardList, Menu, Stethoscope, ClipboardCheck,
  Headphones, Package
} from 'lucide-react';





interface NavItem {
  id: ActiveView;
  label: string;
  icon: React.ReactNode;
  roles: UserRole[];
}

const staffNavItems: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-5 h-5" />, roles: ['super_admin', 'cfo', 'program_manager', 'hear_care_assistant', 'audiology_technician'] },
  { id: 'audiometer', label: 'Audiometer', icon: <Headphones className="w-5 h-5" />, roles: ['super_admin', 'audiology_technician', 'hear_care_assistant', 'program_manager'] },
  { id: 'fittings', label: 'Hearing Aid Fitting', icon: <Package className="w-5 h-5" />, roles: ['super_admin', 'audiology_technician', 'hear_care_assistant', 'program_manager'] },
  { id: 'clients', label: 'Clients', icon: <Users className="w-5 h-5" />, roles: ['super_admin', 'cfo', 'program_manager', 'hear_care_assistant', 'audiology_technician'] },
  { id: 'prescriptions', label: 'Prescriptions', icon: <Stethoscope className="w-5 h-5" />, roles: ['super_admin', 'audiology_technician', 'hear_care_assistant', 'program_manager'] },
  { id: 'ear-images', label: 'Ear Image Review', icon: <Ear className="w-5 h-5" />, roles: ['super_admin', 'audiology_technician', 'hear_care_assistant'] },
  { id: 'self-test', label: 'Hearing Test', icon: <Volume2 className="w-5 h-5" />, roles: ['super_admin', 'cfo', 'program_manager', 'hear_care_assistant', 'audiology_technician'] },
  { id: 'audiogram-review', label: 'Audiogram Review', icon: <ClipboardCheck className="w-5 h-5" />, roles: ['super_admin'] },
  { id: 'staff', label: 'Staff Management', icon: <UserCog className="w-5 h-5" />, roles: ['super_admin', 'cfo', 'program_manager', 'hear_care_assistant', 'audiology_technician'] },
  { id: 'appointments', label: 'Appointments', icon: <Calendar className="w-5 h-5" />, roles: ['super_admin', 'cfo', 'program_manager', 'hear_care_assistant', 'audiology_technician'] },
  { id: 'financials', label: 'Financials', icon: <DollarSign className="w-5 h-5" />, roles: ['super_admin', 'cfo'] },
  { id: 'reports', label: 'Reports', icon: <FileText className="w-5 h-5" />, roles: ['super_admin', 'cfo', 'program_manager'] },
  { id: 'board', label: 'Board Governance', icon: <Building2 className="w-5 h-5" />, roles: ['super_admin', 'cfo'] },
  { id: 'sign-language', label: 'Sign Language', icon: <Hand className="w-5 h-5" />, roles: ['super_admin', 'program_manager', 'hear_care_assistant', 'audiology_technician'] },
  { id: 'notifications', label: 'Notifications', icon: <Bell className="w-5 h-5" />, roles: ['super_admin', 'cfo', 'program_manager', 'hear_care_assistant', 'audiology_technician'] },
  { id: 'settings', label: 'Settings', icon: <Settings className="w-5 h-5" />, roles: ['super_admin', 'cfo'] },
];






const clientNavItems: NavItem[] = [
  { id: 'client-dashboard', label: 'Home', icon: <Home className="w-5 h-5" />, roles: ['client'] },
  { id: 'self-test', label: 'Hearing Test', icon: <Volume2 className="w-5 h-5" />, roles: ['client'] },
  { id: 'my-appointments', label: 'My Appointments', icon: <Calendar className="w-5 h-5" />, roles: ['client'] },
  { id: 'my-records', label: 'My Records', icon: <Activity className="w-5 h-5" />, roles: ['client'] },
  { id: 'sign-language', label: 'Sign Language', icon: <Hand className="w-5 h-5" />, roles: ['client'] },
  { id: 'notifications', label: 'Notifications', icon: <Bell className="w-5 h-5" />, roles: ['client'] },
];

const Sidebar: React.FC = () => {
  const { sidebarOpen, toggleSidebar, currentUser, activeView, setActiveView, logout, unreadCount } = useAppContext();
  const { logoUrl } = useLogoContext();

  const isClient = currentUser?.role === 'client';
  const navItems = isClient ? clientNavItems : staffNavItems;

  // Kingstone Katebe (kkatebe@hotmail.com) gets audiogram-review access regardless of role
  const isKingstone = currentUser?.email?.toLowerCase() === 'kkatebe@hotmail.com';

  const filteredNav = navItems.filter(item => {
    if (!currentUser) return false;
    // Special case: audiogram-review visible to Kingstone Katebe
    if (item.id === 'audiogram-review' && isKingstone) return true;
    return item.roles.includes(currentUser.role);
  });


  return (
    <>
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={toggleSidebar}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed top-0 left-0 h-full bg-white border-r border-slate-200 z-50 transition-all duration-300 flex flex-col
          ${sidebarOpen ? 'w-64' : 'w-20'}
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}
      >
        {/* Header */}
        <div className="flex items-center gap-3 p-4 border-b border-slate-100">
          <div className="w-10 h-10 rounded-xl overflow-hidden flex-shrink-0 shadow-sm border border-slate-100 bg-white flex items-center justify-center p-0.5">
            <img src={logoUrl} alt="ZAHDIP" className="max-w-full max-h-full object-contain" />
          </div>
          {sidebarOpen && (
            <div className="flex-1 min-w-0">
              <h1 className="text-lg font-bold text-teal-800 leading-tight">ZAHDIP</h1>
              <p className="text-[10px] text-teal-600 truncate">Smart Hear Care v11.1</p>

            </div>
          )}
          <button
            onClick={toggleSidebar}
            className="hidden lg:flex items-center justify-center w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-400 transition-colors"
          >
            {sidebarOpen ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
        </div>

        {/* Role Badge */}
        {sidebarOpen && currentUser && (
          <div className="px-4 py-2">
            <span className={`text-[10px] font-bold uppercase px-2 py-1 rounded-full ${
              isClient ? 'bg-cyan-100 text-cyan-700' : 'bg-teal-100 text-teal-700'
            }`}>
              {isClient ? 'Client Portal' : currentUser.role.replace(/_/g, ' ')}
            </span>
          </div>
        )}

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-1">
          {filteredNav.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveView(item.id);
                  if (window.innerWidth < 1024) toggleSidebar();
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all relative group
                  ${isActive
                    ? 'bg-teal-50 text-teal-700 shadow-sm'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }
                `}
                title={!sidebarOpen ? item.label : undefined}
              >
                <span className={`flex-shrink-0 ${isActive ? 'text-teal-600' : 'text-slate-400 group-hover:text-slate-600'}`}>
                  {item.icon}
                </span>
                {sidebarOpen && (
                  <span className="truncate">{item.label}</span>
                )}
                {item.id === 'notifications' && unreadCount > 0 && (
                  <span className={`${sidebarOpen ? 'ml-auto' : 'absolute -top-1 -right-1'} bg-red-500 text-white text-[10px] font-bold min-w-[18px] h-[18px] flex items-center justify-center rounded-full`}>
                    {unreadCount}
                  </span>
                )}
                {isActive && (
                  <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-teal-600 rounded-r-full" />
                )}
              </button>
            );
          })}
        </nav>

        {/* User Profile & Logout */}
        <div className="border-t border-slate-100 p-3">
          {currentUser && (
            <div className={`flex items-center gap-3 px-3 py-2 rounded-xl bg-slate-50 mb-2 ${!sidebarOpen ? 'justify-center' : ''}`}>
              <div className="w-9 h-9 rounded-full overflow-hidden flex-shrink-0 ring-2 ring-teal-200">
                {currentUser.avatar_url ? (
                  <img src={currentUser.avatar_url} alt={currentUser.full_name} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-teal-600 flex items-center justify-center text-white font-bold text-sm">
                    {currentUser.full_name.charAt(0)}
                  </div>
                )}
              </div>
              {sidebarOpen && (
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">{currentUser.full_name}</p>
                  <p className="text-[10px] text-slate-500 truncate capitalize">{currentUser.title || currentUser.role.replace(/_/g, ' ')}</p>
                </div>
              )}
            </div>
          )}
          <button
            onClick={logout}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-red-600 hover:bg-red-50 transition-colors ${!sidebarOpen ? 'justify-center' : ''}`}
          >
            <LogOut className="w-5 h-5 flex-shrink-0" />
            {sidebarOpen && <span>Sign Out</span>}
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
