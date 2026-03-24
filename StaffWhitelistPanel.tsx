import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { toast } from '@/components/ui/use-toast';
import { useAppContext } from '@/contexts/AppContext';
import type { UserRole, StaffWhitelist } from '@/types';
import {
  Users, UserPlus, Search, Edit2, Trash2, Send, X, Check,
  AlertTriangle, Shield, Clock, ChevronDown, RefreshCw,
  Mail, Phone, Briefcase, UserCheck, UserX, Plus, Filter
} from 'lucide-react';

interface WhitelistEntryWithStatus extends StaffWhitelist {
  isRegistered: boolean;
  matchedUserId?: string;
  matchedUserEmail?: string;
}

interface FormData {
  full_name: string;
  email: string;
  phone: string;
  role: UserRole;
  title: string;
}

const emptyForm: FormData = {
  full_name: '',
  email: '',
  phone: '',
  role: 'hear_care_assistant',
  title: '',
};

const roleLabels: Record<string, string> = {
  super_admin: 'Super Admin',
  cfo: 'CFO',
  program_manager: 'Program Manager',
  hear_care_assistant: 'Hear Care Assistant',
  audiology_technician: 'Audiology Technician',
};

const roleColors: Record<string, string> = {
  super_admin: 'bg-red-100 text-red-700 border-red-200',
  cfo: 'bg-amber-100 text-amber-700 border-amber-200',
  program_manager: 'bg-purple-100 text-purple-700 border-purple-200',
  hear_care_assistant: 'bg-blue-100 text-blue-700 border-blue-200',
  audiology_technician: 'bg-emerald-100 text-emerald-700 border-emerald-200',
};

const roleIconColors: Record<string, string> = {
  super_admin: 'text-red-500',
  cfo: 'text-amber-500',
  program_manager: 'text-purple-500',
  hear_care_assistant: 'text-blue-500',
  audiology_technician: 'text-emerald-500',
};

function normalizePhone(phone: string): string {
  return phone.replace(/[\s\-\(\)]/g, '').replace(/^0/, '+260');
}

const StaffWhitelistPanel: React.FC = () => {
  const { currentUser, allUsers } = useAppContext();
  const [entries, setEntries] = useState<WhitelistEntryWithStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [showRoleDropdown, setShowRoleDropdown] = useState(false);

  // Modal states
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showInviteConfirm, setShowInviteConfirm] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<WhitelistEntryWithStatus | null>(null);
  const [formData, setFormData] = useState<FormData>(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [inviting, setInviting] = useState<string | null>(null);

  const loadEntries = useCallback(async () => {
    setLoading(true);
    try {
      const [whitelistRes, usersRes] = await Promise.all([
        supabase.from('staff_whitelist').select('*').order('created_at', { ascending: true }),
        supabase.from('users').select('id, email, phone, full_name'),
      ]);

      if (whitelistRes.error) throw whitelistRes.error;

      const users = usersRes.data || [];
      const enriched: WhitelistEntryWithStatus[] = (whitelistRes.data || []).map((entry: any) => {
        const normalizedEntryEmail = (entry.email || '').toLowerCase().trim();
        const normalizedEntryPhone = normalizePhone(entry.phone || '');

        let matchedUser = null;
        for (const user of users) {
          const userEmail = (user.email || '').toLowerCase().trim();
          const userPhone = normalizePhone(user.phone || '');

          if (
            (normalizedEntryEmail && userEmail && normalizedEntryEmail === userEmail) ||
            (normalizedEntryPhone && userPhone && normalizedEntryPhone === userPhone)
          ) {
            matchedUser = user;
            break;
          }
        }

        return {
          ...entry,
          isRegistered: !!matchedUser,
          matchedUserId: matchedUser?.id,
          matchedUserEmail: matchedUser?.email,
        };
      });

      setEntries(enriched);
    } catch (err: any) {
      toast({ title: 'Error', description: 'Failed to load whitelist entries.', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEntries();
  }, [loadEntries]);

  // Filter entries
  const filteredEntries = entries.filter((entry) => {
    const matchesSearch =
      !searchQuery ||
      entry.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (entry.email || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (entry.phone || '').includes(searchQuery) ||
      (entry.title || '').toLowerCase().includes(searchQuery.toLowerCase());

    const matchesRole = roleFilter === 'all' || entry.role === roleFilter;
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'registered' && entry.isRegistered) ||
      (statusFilter === 'pending' && !entry.isRegistered);

    return matchesSearch && matchesRole && matchesStatus;
  });

  // Stats
  const totalEntries = entries.length;
  const registeredCount = entries.filter((e) => e.isRegistered).length;
  const pendingCount = entries.filter((e) => !e.isRegistered).length;
  const uniqueRoles = [...new Set(entries.map((e) => e.role))].length;

  // CRUD Handlers
  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.full_name.trim()) {
      toast({ title: 'Validation Error', description: 'Full name is required.', variant: 'destructive' });
      return;
    }
    if (!formData.email.trim() && !formData.phone.trim()) {
      toast({ title: 'Validation Error', description: 'At least an email or phone number is required.', variant: 'destructive' });
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.from('staff_whitelist').insert({
        full_name: formData.full_name.trim(),
        email: formData.email.trim().toLowerCase() || null,
        phone: formData.phone.trim() || null,
        role: formData.role,
        title: formData.title.trim() || null,
      });

      if (error) throw error;

      toast({ title: 'Staff Added', description: `${formData.full_name} has been added to the whitelist.` });
      setShowAddModal(false);
      setFormData(emptyForm);
      loadEntries();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message || 'Failed to add entry.', variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEntry) return;
    if (!formData.full_name.trim()) {
      toast({ title: 'Validation Error', description: 'Full name is required.', variant: 'destructive' });
      return;
    }
    if (!formData.email.trim() && !formData.phone.trim()) {
      toast({ title: 'Validation Error', description: 'At least an email or phone number is required.', variant: 'destructive' });
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase
        .from('staff_whitelist')
        .update({
          full_name: formData.full_name.trim(),
          email: formData.email.trim().toLowerCase() || null,
          phone: formData.phone.trim() || null,
          role: formData.role,
          title: formData.title.trim() || null,
        })
        .eq('id', selectedEntry.id);

      if (error) throw error;

      toast({ title: 'Entry Updated', description: `${formData.full_name} has been updated.` });
      setShowEditModal(false);
      setSelectedEntry(null);
      setFormData(emptyForm);
      loadEntries();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message || 'Failed to update entry.', variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedEntry) return;
    setSubmitting(true);
    try {
      const { error } = await supabase
        .from('staff_whitelist')
        .delete()
        .eq('id', selectedEntry.id);

      if (error) throw error;

      toast({ title: 'Entry Removed', description: `${selectedEntry.full_name} has been removed from the whitelist.` });
      setShowDeleteConfirm(false);
      setSelectedEntry(null);
      loadEntries();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message || 'Failed to delete entry.', variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendInvitation = async (entry: WhitelistEntryWithStatus) => {
    if (entry.isRegistered) {
      toast({ title: 'Already Registered', description: `${entry.full_name} has already signed up.` });
      return;
    }

    setInviting(entry.id);
    try {
      // Create notification for all super_admin users about the invitation
      const adminUsers = allUsers.filter((u) => u.role === 'super_admin' || u.role === 'cfo');
      const notificationPromises = adminUsers.map((admin) =>
        supabase.from('notifications').insert({
          user_id: admin.id,
          title: 'Staff Invitation Sent',
          message: `An invitation has been sent to ${entry.full_name} (${entry.email || entry.phone}) to join ZAHDIP as ${roleLabels[entry.role] || entry.role}. Contact: ${entry.email || ''} ${entry.phone || ''}`,
          type: 'invitation',
          is_read: false,
        })
      );

      await Promise.all(notificationPromises);

      toast({
        title: 'Invitation Sent',
        description: `Invitation notification created for ${entry.full_name}. Admins have been notified.`,
      });
    } catch (err: any) {
      toast({ title: 'Error', description: 'Failed to send invitation.', variant: 'destructive' });
    } finally {
      setInviting(null);
    }
  };

  const openEditModal = (entry: WhitelistEntryWithStatus) => {
    setSelectedEntry(entry);
    setFormData({
      full_name: entry.full_name,
      email: entry.email || '',
      phone: entry.phone || '',
      role: entry.role as UserRole,
      title: entry.title || '',
    });
    setShowEditModal(true);
  };

  const openDeleteConfirm = (entry: WhitelistEntryWithStatus) => {
    setSelectedEntry(entry);
    setShowDeleteConfirm(true);
  };

  // Stat cards
  const stats = [
    {
      label: 'Total Entries',
      value: totalEntries,
      icon: <Users className="w-5 h-5" />,
      color: 'bg-slate-50 text-slate-700 border-slate-200',
      iconColor: 'text-slate-500',
    },
    {
      label: 'Registered',
      value: registeredCount,
      icon: <UserCheck className="w-5 h-5" />,
      color: 'bg-green-50 text-green-700 border-green-200',
      iconColor: 'text-green-500',
    },
    {
      label: 'Pending Sign-Up',
      value: pendingCount,
      icon: <Clock className="w-5 h-5" />,
      color: 'bg-amber-50 text-amber-700 border-amber-200',
      iconColor: 'text-amber-500',
    },
    {
      label: 'Roles Defined',
      value: uniqueRoles,
      icon: <Shield className="w-5 h-5" />,
      color: 'bg-blue-50 text-blue-700 border-blue-200',
      iconColor: 'text-blue-500',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Shield className="w-5 h-5 text-teal-600" />
            Staff Whitelist Management
          </h3>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage auto-classification entries. Staff matching these records are automatically assigned roles on sign-up.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={loadEntries}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-sm font-medium transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            onClick={() => {
              setFormData(emptyForm);
              setShowAddModal(true);
            }}
            className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-4 py-2.5 rounded-xl font-medium transition-colors text-sm shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Add to Whitelist
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className={`rounded-2xl border p-4 ${stat.color}`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className={stat.iconColor}>{stat.icon}</span>
            </div>
            <p className="text-2xl font-bold">{stat.value}</p>
            <p className="text-xs font-medium opacity-75 mt-0.5">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Search & Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
        <div className="flex flex-col sm:flex-row gap-3">
          {/* Search */}
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by name, email, phone, or title..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none text-sm"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Role Filter */}
          <div className="relative">
            <button
              onClick={() => setShowRoleDropdown(!showRoleDropdown)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors min-w-[160px] justify-between"
            >
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-slate-400" />
                <span>{roleFilter === 'all' ? 'All Roles' : roleLabels[roleFilter]}</span>
              </div>
              <ChevronDown className="w-4 h-4 text-slate-400" />
            </button>
            {showRoleDropdown && (
              <div className="absolute right-0 top-full mt-1 bg-white rounded-xl border border-slate-200 shadow-lg z-20 min-w-[200px] py-1">
                <button
                  onClick={() => { setRoleFilter('all'); setShowRoleDropdown(false); }}
                  className={`w-full text-left px-4 py-2 text-sm hover:bg-slate-50 ${roleFilter === 'all' ? 'text-teal-700 font-medium bg-teal-50' : 'text-slate-700'}`}
                >
                  All Roles
                </button>
                {Object.entries(roleLabels).map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => { setRoleFilter(key); setShowRoleDropdown(false); }}
                    className={`w-full text-left px-4 py-2 text-sm hover:bg-slate-50 ${roleFilter === key ? 'text-teal-700 font-medium bg-teal-50' : 'text-slate-700'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Status Filter */}
          <div className="flex gap-1 bg-slate-100 p-1 rounded-xl">
            {[
              { id: 'all', label: 'All' },
              { id: 'registered', label: 'Registered' },
              { id: 'pending', label: 'Pending' },
            ].map((opt) => (
              <button
                key={opt.id}
                onClick={() => setStatusFilter(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  statusFilter === opt.id
                    ? 'bg-white text-teal-700 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="flex flex-col items-center gap-3">
              <div className="w-8 h-8 border-3 border-teal-200 border-t-teal-600 rounded-full animate-spin" />
              <p className="text-sm text-slate-500">Loading whitelist...</p>
            </div>
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 px-4">
            <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mb-4">
              <Users className="w-8 h-8 text-slate-400" />
            </div>
            <p className="text-slate-600 font-medium">No entries found</p>
            <p className="text-sm text-slate-400 mt-1">
              {searchQuery || roleFilter !== 'all' || statusFilter !== 'all'
                ? 'Try adjusting your filters.'
                : 'Add staff members to the whitelist to enable auto-classification.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider px-5 py-3.5">
                    Staff Member
                  </th>
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider px-5 py-3.5">
                    Contact
                  </th>
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider px-5 py-3.5">
                    Role
                  </th>
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider px-5 py-3.5">
                    Title
                  </th>
                  <th className="text-center text-xs font-semibold text-slate-500 uppercase tracking-wider px-5 py-3.5">
                    Status
                  </th>
                  <th className="text-right text-xs font-semibold text-slate-500 uppercase tracking-wider px-5 py-3.5">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filteredEntries.map((entry) => (
                  <tr
                    key={entry.id}
                    className="hover:bg-slate-50/60 transition-colors group"
                  >
                    {/* Name */}
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 font-bold text-sm ${
                            entry.isRegistered
                              ? 'bg-green-100 text-green-700'
                              : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          {entry.full_name
                            .split(' ')
                            .map((n) => n[0])
                            .join('')
                            .slice(0, 2)
                            .toUpperCase()}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{entry.full_name}</p>
                          <p className="text-xs text-slate-400">
                            Added {new Date(entry.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* Contact */}
                    <td className="px-5 py-4">
                      <div className="space-y-1">
                        {entry.email && (
                          <div className="flex items-center gap-1.5 text-sm text-slate-600">
                            <Mail className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                            <span className="truncate max-w-[200px]">{entry.email}</span>
                          </div>
                        )}
                        {entry.phone && (
                          <div className="flex items-center gap-1.5 text-sm text-slate-600">
                            <Phone className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                            <span>{entry.phone}</span>
                          </div>
                        )}
                        {!entry.email && !entry.phone && (
                          <span className="text-xs text-slate-400 italic">No contact info</span>
                        )}
                      </div>
                    </td>

                    {/* Role */}
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border ${
                          roleColors[entry.role] || 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}
                      >
                        <Briefcase className={`w-3 h-3 ${roleIconColors[entry.role] || 'text-slate-400'}`} />
                        {roleLabels[entry.role] || entry.role}
                      </span>
                    </td>

                    {/* Title */}
                    <td className="px-5 py-4">
                      <span className="text-sm text-slate-600">{entry.title || '-'}</span>
                    </td>

                    {/* Status */}
                    <td className="px-5 py-4 text-center">
                      {entry.isRegistered ? (
                        <div className="inline-flex flex-col items-center gap-1">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-green-100 text-green-700 border border-green-200">
                            <UserCheck className="w-3.5 h-3.5" />
                            Registered
                          </span>
                          {entry.matchedUserEmail && (
                            <span className="text-[10px] text-slate-400 truncate max-w-[140px]">
                              as {entry.matchedUserEmail}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-amber-50 text-amber-600 border border-amber-200">
                          <Clock className="w-3.5 h-3.5" />
                          Pending
                        </span>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-1">
                        {!entry.isRegistered && (
                          <button
                            onClick={() => handleSendInvitation(entry)}
                            disabled={inviting === entry.id}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-teal-50 text-teal-700 hover:bg-teal-100 border border-teal-200 transition-colors disabled:opacity-50"
                            title="Send Invitation"
                          >
                            {inviting === entry.id ? (
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Send className="w-3.5 h-3.5" />
                            )}
                            Invite
                          </button>
                        )}
                        <button
                          onClick={() => openEditModal(entry)}
                          className="p-2 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                          title="Edit Entry"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => openDeleteConfirm(entry)}
                          className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                          title="Delete Entry"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Footer */}
        {filteredEntries.length > 0 && (
          <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
            <p className="text-xs text-slate-500">
              Showing {filteredEntries.length} of {totalEntries} entries
            </p>
            <div className="flex items-center gap-3 text-xs text-slate-500">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-green-500" /> {registeredCount} registered
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-amber-500" /> {pendingCount} pending
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Info Banner */}
      <div className="bg-gradient-to-r from-teal-50 to-blue-50 rounded-2xl border border-teal-200 p-5">
        <div className="flex gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-100 flex items-center justify-center flex-shrink-0">
            <Shield className="w-5 h-5 text-teal-600" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-teal-900">How Auto-Classification Works</h4>
            <p className="text-xs text-teal-700 mt-1 leading-relaxed">
              When a new user signs up, the system checks their email and phone number against this whitelist.
              If a match is found, they are automatically assigned the corresponding staff role and title.
              Users not on the whitelist are classified as <strong>Client</strong> users with limited access.
              Use the <strong>"Invite"</strong> button to notify admins about pending staff who haven't signed up yet.
            </p>
          </div>
        </div>
      </div>

      {/* ===== MODALS ===== */}

      {/* Add Modal */}
      {showAddModal && (
        <ModalOverlay onClose={() => setShowAddModal(false)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 overflow-hidden">
            <div className="bg-gradient-to-r from-teal-600 to-teal-700 px-6 py-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
                    <UserPlus className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white">Add to Whitelist</h3>
                    <p className="text-teal-100 text-xs">New staff member for auto-classification</p>
                  </div>
                </div>
                <button onClick={() => setShowAddModal(false)} className="text-white/70 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <form onSubmit={handleAdd} className="p-6 space-y-4">
              <WhitelistForm formData={formData} setFormData={setFormData} />
              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 flex items-center justify-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-5 py-2.5 rounded-xl font-medium transition-colors disabled:opacity-50"
                >
                  {submitting ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Plus className="w-4 h-4" />
                  )}
                  {submitting ? 'Adding...' : 'Add to Whitelist'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}

      {/* Edit Modal */}
      {showEditModal && selectedEntry && (
        <ModalOverlay onClose={() => { setShowEditModal(false); setSelectedEntry(null); }}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 overflow-hidden">
            <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
                    <Edit2 className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white">Edit Whitelist Entry</h3>
                    <p className="text-blue-100 text-xs">Update {selectedEntry.full_name}</p>
                  </div>
                </div>
                <button onClick={() => { setShowEditModal(false); setSelectedEntry(null); }} className="text-white/70 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <form onSubmit={handleEdit} className="p-6 space-y-4">
              {selectedEntry.isRegistered && (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200">
                  <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0" />
                  <p className="text-xs text-amber-700">
                    This person has already signed up. Changes here will only affect future sign-ups with matching credentials.
                  </p>
                </div>
              )}
              <WhitelistForm formData={formData} setFormData={setFormData} />
              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-xl font-medium transition-colors disabled:opacity-50"
                >
                  {submitting ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4" />
                  )}
                  {submitting ? 'Saving...' : 'Save Changes'}
                </button>
                <button
                  type="button"
                  onClick={() => { setShowEditModal(false); setSelectedEntry(null); }}
                  className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}

      {/* Delete Confirmation */}
      {showDeleteConfirm && selectedEntry && (
        <ModalOverlay onClose={() => { setShowDeleteConfirm(false); setSelectedEntry(null); }}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden">
            <div className="p-6">
              <div className="flex items-center gap-4 mb-4">
                <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0">
                  <Trash2 className="w-6 h-6 text-red-600" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Remove from Whitelist</h3>
                  <p className="text-sm text-slate-500">This action cannot be undone.</p>
                </div>
              </div>

              <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-5">
                <p className="text-sm text-red-800">
                  Are you sure you want to remove <strong>{selectedEntry.full_name}</strong> from the staff whitelist?
                </p>
                {selectedEntry.isRegistered ? (
                  <p className="text-xs text-red-600 mt-2">
                    This person has already signed up. Removing them from the whitelist will not affect their existing account,
                    but they won't be auto-classified as staff if they sign up again.
                  </p>
                ) : (
                  <p className="text-xs text-red-600 mt-2">
                    This person has not signed up yet. Removing them means they will be classified as a Client if they sign up later.
                  </p>
                )}
              </div>

              <div className="flex gap-3">
                <button
                  onClick={handleDelete}
                  disabled={submitting}
                  className="flex-1 flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 text-white px-5 py-2.5 rounded-xl font-medium transition-colors disabled:opacity-50"
                >
                  {submitting ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                  {submitting ? 'Removing...' : 'Remove'}
                </button>
                <button
                  onClick={() => { setShowDeleteConfirm(false); setSelectedEntry(null); }}
                  className="flex-1 px-5 py-2.5 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
};

// ===== Sub-Components =====

const ModalOverlay: React.FC<{ children: React.ReactNode; onClose: () => void }> = ({ children, onClose }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center">
    <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
    <div className="relative z-10 w-full flex items-center justify-center">{children}</div>
  </div>
);

const WhitelistForm: React.FC<{
  formData: FormData;
  setFormData: React.Dispatch<React.SetStateAction<FormData>>;
}> = ({ formData, setFormData }) => {
  const update = (field: keyof FormData, value: string) =>
    setFormData((prev) => ({ ...prev, [field]: value }));

  return (
    <div className="space-y-4">
      {/* Full Name */}
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">
          Full Name <span className="text-red-500">*</span>
        </label>
        <div className="relative">
          <Users className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={formData.full_name}
            onChange={(e) => update('full_name', e.target.value)}
            placeholder="e.g. John Mwanza"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none text-sm"
            required
          />
        </div>
      </div>

      {/* Email & Phone */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Email Address
          </label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="email"
              value={formData.email}
              onChange={(e) => update('email', e.target.value)}
              placeholder="email@example.com"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none text-sm"
            />
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Phone Number
          </label>
          <div className="relative">
            <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="tel"
              value={formData.phone}
              onChange={(e) => update('phone', e.target.value)}
              placeholder="+260 9XX XXX XXX"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none text-sm"
            />
          </div>
        </div>
      </div>
      <p className="text-xs text-slate-400 -mt-2">
        At least one contact method (email or phone) is required for matching.
      </p>

      {/* Role & Title */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Role <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <Shield className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <select
              value={formData.role}
              onChange={(e) => update('role', e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none text-sm appearance-none bg-white"
            >
              {Object.entries(roleLabels).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Job Title
          </label>
          <div className="relative">
            <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={formData.title}
              onChange={(e) => update('title', e.target.value)}
              placeholder="e.g. Senior Audiologist"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none text-sm"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default StaffWhitelistPanel;
