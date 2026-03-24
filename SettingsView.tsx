import React, { useState } from 'react';
import { useAppContext } from '@/contexts/AppContext';
import { supabase } from '@/lib/supabase';
import { toast } from '@/components/ui/use-toast';
import {
  Settings, Users, Shield, Bell, Database, Key,
  Save, Plus, X, Edit2, Trash2, UserPlus, ListChecks, Palette, PenTool
} from 'lucide-react';
import type { User, UserRole } from '@/types';
import StaffWhitelistPanel from '@/components/settings/StaffWhitelistPanel';
import BrandingPanel from '@/components/settings/BrandingPanel';
import SignatureManagement from '@/components/signatures/SignatureManagement';

type SettingsTab = 'users' | 'whitelist' | 'branding' | 'signatures' | 'system' | 'security';

const SettingsView: React.FC = () => {
  const { currentUser, allUsers, refreshData } = useAppContext();
  const [activeTab, setActiveTab] = useState<SettingsTab>('users');
  const [showAddUser, setShowAddUser] = useState(false);
  const [newUser, setNewUser] = useState({
    full_name: '', email: '', role: 'hear_care_assistant' as UserRole,
    phone: '', title: ''
  });

  const isSuperAdmin = currentUser?.role === 'super_admin';
  const isCFO = currentUser?.role === 'cfo';
  const isStaff = currentUser?.role !== 'client';

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUser.full_name || !newUser.email) return;
    const { error } = await supabase.from('users').insert(newUser);
    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      toast({ title: 'User Added', description: `${newUser.full_name} has been added.` });
      setNewUser({ full_name: '', email: '', role: 'hear_care_assistant', phone: '', title: '' });
      setShowAddUser(false);
      refreshData();
    }
  };

  const handleToggleActive = async (user: User) => {
    await supabase.from('users').update({ is_active: !user.is_active }).eq('id', user.id);
    toast({ title: user.is_active ? 'User Deactivated' : 'User Activated' });
    refreshData();
  };

  const roleLabels: Record<string, string> = {
    super_admin: 'Super Admin',
    cfo: 'CFO',
    program_manager: 'Program Manager',
    hear_care_assistant: 'Hear Care Assistant',
    audiology_technician: 'Audiology Technician',
    client: 'Client',
  };

  const roleColors: Record<string, string> = {
    super_admin: 'bg-red-100 text-red-700',
    cfo: 'bg-amber-100 text-amber-700',
    program_manager: 'bg-purple-100 text-purple-700',
    hear_care_assistant: 'bg-blue-100 text-blue-700',
    audiology_technician: 'bg-emerald-100 text-emerald-700',
    client: 'bg-slate-100 text-slate-600',
  };

  const tabs: { id: SettingsTab; label: string; icon: React.ReactNode; superAdminOnly?: boolean; adminOnly?: boolean; staffOnly?: boolean }[] = [
    { id: 'users', label: 'User Management', icon: <Users className="w-4 h-4" /> },
    { id: 'whitelist', label: 'Staff Whitelist', icon: <ListChecks className="w-4 h-4" />, superAdminOnly: true },
    { id: 'branding', label: 'Branding', icon: <Palette className="w-4 h-4" />, adminOnly: true },
    { id: 'signatures', label: 'My Signature', icon: <PenTool className="w-4 h-4" />, staffOnly: true },
    { id: 'system', label: 'System', icon: <Database className="w-4 h-4" /> },
    { id: 'security', label: 'Security', icon: <Shield className="w-4 h-4" /> },
  ];

  const visibleTabs = tabs.filter(tab => {
    if (tab.superAdminOnly) return isSuperAdmin;
    if (tab.adminOnly) return isSuperAdmin || isCFO;
    if (tab.staffOnly) return isStaff;
    return true;
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Settings</h2>
        <p className="text-slate-500 text-sm">System configuration, branding, signatures, and user management</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit flex-wrap">
        {visibleTabs.map((tab) => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === tab.id ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
            }`}>
            {tab.icon} {tab.label}
          </button>
        ))}
      </div>

      {/* User Management Tab */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button onClick={() => setShowAddUser(true)}
              className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-4 py-2.5 rounded-xl font-medium transition-colors">
              <UserPlus className="w-4 h-4" /> Add User
            </button>
          </div>

          {showAddUser && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-slate-900">Add New User</h3>
                <button onClick={() => setShowAddUser(false)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
              </div>
              <form onSubmit={handleAddUser} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Full Name *</label>
                    <input value={newUser.full_name} onChange={(e) => setNewUser(p => ({ ...p, full_name: e.target.value }))}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none" required />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Email *</label>
                    <input type="email" value={newUser.email} onChange={(e) => setNewUser(p => ({ ...p, email: e.target.value }))}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none" required />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Role *</label>
                    <select value={newUser.role} onChange={(e) => setNewUser(p => ({ ...p, role: e.target.value as UserRole }))}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none">
                      {Object.entries(roleLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Phone</label>
                    <input value={newUser.phone} onChange={(e) => setNewUser(p => ({ ...p, phone: e.target.value }))}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Title</label>
                    <input value={newUser.title} onChange={(e) => setNewUser(p => ({ ...p, title: e.target.value }))}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none" />
                  </div>
                </div>
                <div className="flex gap-3">
                  <button type="submit" className="bg-teal-600 hover:bg-teal-700 text-white px-5 py-2.5 rounded-xl font-medium transition-colors">Add User</button>
                  <button type="button" onClick={() => setShowAddUser(false)} className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium transition-colors">Cancel</button>
                </div>
              </form>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-slate-50">
                    <th className="text-left text-xs font-semibold text-slate-500 uppercase px-4 py-3">User</th>
                    <th className="text-left text-xs font-semibold text-slate-500 uppercase px-4 py-3">Email</th>
                    <th className="text-left text-xs font-semibold text-slate-500 uppercase px-4 py-3">Role</th>
                    <th className="text-left text-xs font-semibold text-slate-500 uppercase px-4 py-3">Title</th>
                    <th className="text-left text-xs font-semibold text-slate-500 uppercase px-4 py-3">Status</th>
                    {isSuperAdmin && (
                      <th className="text-right text-xs font-semibold text-slate-500 uppercase px-4 py-3">Actions</th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {allUsers.map((user) => (
                    <tr key={user.id} className="border-t border-slate-50 hover:bg-slate-50/50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full overflow-hidden bg-teal-100 flex-shrink-0">
                            {user.avatar_url ? (
                              <img src={user.avatar_url} alt={user.full_name} className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-teal-600 font-bold text-sm">
                                {user.full_name.charAt(0)}
                              </div>
                            )}
                          </div>
                          <span className="text-sm font-medium text-slate-900">{user.full_name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-600">{user.email}</td>
                      <td className="px-4 py-3">
                        <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${roleColors[user.role]}`}>
                          {roleLabels[user.role]}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-600">{user.title || '-'}</td>
                      <td className="px-4 py-3">
                        <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${
                          user.is_active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                        }`}>
                          {user.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      {isSuperAdmin && (
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => handleToggleActive(user)}
                            className={`text-xs font-medium px-3 py-1.5 rounded-lg transition-colors ${
                              user.is_active
                                ? 'text-red-600 hover:bg-red-50 border border-red-200'
                                : 'text-green-600 hover:bg-green-50 border border-green-200'
                            }`}
                          >
                            {user.is_active ? 'Deactivate' : 'Activate'}
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Staff Whitelist Tab (Super Admin Only) */}
      {activeTab === 'whitelist' && isSuperAdmin && (
        <StaffWhitelistPanel />
      )}

      {/* Branding Tab */}
      {activeTab === 'branding' && (isSuperAdmin || isCFO) && (
        <BrandingPanel />
      )}

      {/* Digital Signatures Tab */}
      {activeTab === 'signatures' && isStaff && (
        <SignatureManagement />
      )}

      {/* System Tab */}
      {activeTab === 'system' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-lg font-bold text-slate-900 mb-4">System Information</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <InfoRow label="Application" value="ZAHDIP Smart Hear Care v11.0" />
              <InfoRow label="Database" value="Supabase PostgreSQL" />
              <InfoRow label="Platform" value="Web Application (React)" />
              <InfoRow label="Total Users" value={`${allUsers.length} registered`} />
              <InfoRow label="Last Updated" value={new Date().toLocaleDateString()} />
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-lg font-bold text-slate-900 mb-4">Automation Rules</h3>
            <div className="space-y-3">
              {[
                { rule: 'Staff fails to log in', action: 'Notify CEO & CFO', active: true },
                { rule: 'Daily report not submitted', action: 'Send reminder', active: true },
                { rule: 'Vulnerable client registered', action: 'Apply fee exemption', active: true },
                { rule: 'Ear image uploaded', action: 'Notify specialists', active: true },
                { rule: 'Board meeting in 14 days', action: 'Send reminder', active: true },
                { rule: 'NAPSA deadline in 5 days', action: 'Alert CFO', active: true },
                { rule: 'New staff signs up via whitelist', action: 'Auto-assign role & title', active: true },
                { rule: 'Invitation sent for pending staff', action: 'Notify all admins', active: true },
                { rule: 'Logo updated by admin', action: 'Apply across all views', active: true },
                { rule: 'Document digitally signed', action: 'Log signature hash & notify parties', active: true },
                { rule: 'Prescription signed by prescriber', action: 'Update status to signed', active: true },
              ].map((item, i) => (
                <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-slate-50">
                  <div>
                    <p className="text-sm font-medium text-slate-900">IF {item.rule}</p>
                    <p className="text-xs text-slate-500">THEN {item.action}</p>
                  </div>
                  <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${item.active ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-600'}`}>
                    {item.active ? 'Active' : 'Inactive'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Security Tab */}
      {activeTab === 'security' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-lg font-bold text-slate-900 mb-4">Role Permissions</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50">
                    <th className="text-left px-3 py-2 font-semibold text-slate-500">Module</th>
                    <th className="text-center px-3 py-2 font-semibold text-slate-500">Super Admin</th>
                    <th className="text-center px-3 py-2 font-semibold text-slate-500">CFO</th>
                    <th className="text-center px-3 py-2 font-semibold text-slate-500">Prog. Mgr</th>
                    <th className="text-center px-3 py-2 font-semibold text-slate-500">Assistant</th>
                    <th className="text-center px-3 py-2 font-semibold text-slate-500">Technician</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    { module: 'Dashboard', perms: [true, true, true, true, true] },
                    { module: 'Clients', perms: [true, true, true, true, true] },
                    { module: 'Staff Mgmt', perms: [true, true, true, true, true] },
                    { module: 'Staff Whitelist', perms: [true, false, false, false, false] },
                    { module: 'Branding', perms: [true, true, false, false, false] },
                    { module: 'Digital Signatures', perms: [true, true, true, true, true] },
                    { module: 'Financials', perms: [true, true, false, false, false] },
                    { module: 'Board', perms: [true, true, false, false, false] },
                    { module: 'Settings', perms: [true, true, false, false, false] },
                    { module: 'Reports', perms: [true, true, true, false, false] },
                  ].map((row) => (
                    <tr key={row.module} className="border-t border-slate-50">
                      <td className="px-3 py-2 font-medium text-slate-900">{row.module}</td>
                      {row.perms.map((p, i) => (
                        <td key={i} className="px-3 py-2 text-center">
                          {p ? (
                            <span className="inline-block w-5 h-5 rounded-full bg-green-100 text-green-600 leading-5 text-xs font-bold">
                              <svg className="w-3 h-3 mx-auto mt-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                            </span>
                          ) : (
                            <span className="inline-block w-5 h-5 rounded-full bg-red-100 text-red-400 leading-5 text-xs">
                              <svg className="w-3 h-3 mx-auto mt-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" /></svg>
                            </span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const InfoRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="flex justify-between py-2 border-b border-slate-50">
    <span className="text-sm text-slate-500">{label}</span>
    <span className="text-sm font-medium text-slate-900">{value}</span>
  </div>
);

export default SettingsView;
