import React, { useEffect, useState } from 'react';
import { useAppContext } from '@/contexts/AppContext';
import { supabase } from '@/lib/supabase';
import type { Client, EarImage } from '@/types';
import { MILESTONE_STAGES, MILESTONE_LABELS } from '@/types';
import { toast } from '@/components/ui/use-toast';
import EarImageUpload from '@/components/ear-images/EarImageUpload';
import EarImageViewer from '@/components/ear-images/EarImageViewer';
import {
  Users, Plus, Search, Filter, ChevronRight, Shield, ShieldAlert,
  Phone, Mail, Calendar, X, ArrowRight, Eye, Edit2, Trash2,
  Camera, Ear, ZoomIn, Image as ImageIcon, Clock, CheckCircle2,
  AlertTriangle
} from 'lucide-react';

const ClientsView: React.FC = () => {
  const { currentUser, allUsers } = useAppContext();
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMilestone, setFilterMilestone] = useState<string>('all');
  const [filterVulnerable, setFilterVulnerable] = useState<string>('all');
  const [showForm, setShowForm] = useState(false);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [showDetail, setShowDetail] = useState(false);
  const [clientEarImages, setClientEarImages] = useState<EarImage[]>([]);
  const [earImagesLoading, setEarImagesLoading] = useState(false);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);
  const [activeDetailTab, setActiveDetailTab] = useState<'info' | 'ears' | 'milestone'>('info');

  useEffect(() => {
    loadClients();
  }, []);

  const loadClients = async () => {
    setLoading(true);
    const { data } = await supabase.from('clients').select('*').order('created_at', { ascending: false });
    if (data) setClients(data);
    setLoading(false);
  };

  const loadClientEarImages = async (clientId: string) => {
    setEarImagesLoading(true);
    const { data } = await supabase
      .from('ear_images')
      .select('*')
      .eq('client_id', clientId)
      .order('created_at', { ascending: false });
    setClientEarImages(data || []);
    setEarImagesLoading(false);
  };

  const openClientDetail = (client: Client) => {
    setSelectedClient(client);
    setShowDetail(true);
    setActiveDetailTab('info');
    loadClientEarImages(client.id);
  };

  const filteredClients = clients.filter(c => {
    const matchSearch = c.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.phone?.includes(searchQuery) || c.ear_condition?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchMilestone = filterMilestone === 'all' || c.milestone === filterMilestone;
    const matchVulnerable = filterVulnerable === 'all' ||
      (filterVulnerable === 'yes' && c.is_vulnerable) ||
      (filterVulnerable === 'no' && !c.is_vulnerable);
    return matchSearch && matchMilestone && matchVulnerable;
  });

  const [formData, setFormData] = useState({
    full_name: '', date_of_birth: '', gender: '', phone: '', email: '',
    address: '', hearing_history: '', ear_condition: '',
    is_vulnerable: false, vulnerability_reasons: [] as string[],
  });

  const vulnerabilityOptions = [
    { value: 'unemployed', label: 'Unemployed' },
    { value: 'physical_disability', label: 'Physical Disability' },
    { value: 'mental_health', label: 'Mental Health' },
    { value: 'senior_60plus', label: 'Senior (60+)' },
    { value: 'student', label: 'Student' },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.full_name) return;
    const fee_exempt = formData.is_vulnerable && formData.vulnerability_reasons.length > 0;
    await supabase.from('clients').insert({
      ...formData,
      fee_exempt,
      registered_by: currentUser?.id,
      milestone: 'registration',
    });
    toast({ title: 'Client Registered', description: `${formData.full_name} has been registered.` });
    setFormData({ full_name: '', date_of_birth: '', gender: '', phone: '', email: '', address: '', hearing_history: '', ear_condition: '', is_vulnerable: false, vulnerability_reasons: [] });
    setShowForm(false);
    loadClients();
  };

  const handleUpdateMilestone = async (clientId: string, newMilestone: string) => {
    await supabase.from('clients').update({ milestone: newMilestone }).eq('id', clientId);
    toast({ title: 'Milestone Updated' });
    loadClients();
    if (selectedClient?.id === clientId) {
      setSelectedClient(prev => prev ? { ...prev, milestone: newMilestone as any } : null);
    }
  };

  const handleDeleteClient = async (clientId: string) => {
    if (!confirm('Are you sure you want to delete this client?')) return;
    await supabase.from('clients').delete().eq('id', clientId);
    toast({ title: 'Client Deleted' });
    setShowDetail(false);
    setSelectedClient(null);
    loadClients();
  };

  const toggleVulnerability = (reason: string) => {
    setFormData(prev => {
      const reasons = prev.vulnerability_reasons.includes(reason)
        ? prev.vulnerability_reasons.filter(r => r !== reason)
        : [...prev.vulnerability_reasons, reason];
      return { ...prev, vulnerability_reasons: reasons, is_vulnerable: reasons.length > 0 };
    });
  };

  const getEarImageCount = (clientId: string) => {
    // This is a quick indicator, actual count loaded on detail view
    return null;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Client Management</h2>
          <p className="text-slate-500 text-sm">{clients.length} total clients &middot; {clients.filter(c => c.is_vulnerable).length} vulnerable</p>
        </div>
        <button onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-4 py-2.5 rounded-xl font-medium transition-colors">
          <Plus className="w-4 h-4" /> Register Client
        </button>
      </div>

      {/* Registration Form */}
      {showForm && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-slate-900">New Client Registration</h3>
            <button onClick={() => setShowForm(false)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Full Name *</label>
                <input value={formData.full_name} onChange={(e) => setFormData(p => ({ ...p, full_name: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none" required />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Date of Birth</label>
                <input type="date" value={formData.date_of_birth} onChange={(e) => setFormData(p => ({ ...p, date_of_birth: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Gender</label>
                <select value={formData.gender} onChange={(e) => setFormData(p => ({ ...p, gender: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none">
                  <option value="">Select...</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Phone</label>
                <input value={formData.phone} onChange={(e) => setFormData(p => ({ ...p, phone: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
                <input type="email" value={formData.email} onChange={(e) => setFormData(p => ({ ...p, email: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Address</label>
                <input value={formData.address} onChange={(e) => setFormData(p => ({ ...p, address: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none" />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Hearing History</label>
                <textarea value={formData.hearing_history} onChange={(e) => setFormData(p => ({ ...p, hearing_history: e.target.value }))}
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none min-h-[80px]" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Ear Condition</label>
                <textarea value={formData.ear_condition} onChange={(e) => setFormData(p => ({ ...p, ear_condition: e.target.value }))}
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none min-h-[80px]" />
              </div>
            </div>

            {/* Vulnerability Assessment */}
            <div className="bg-amber-50 rounded-xl p-4 border border-amber-200">
              <div className="flex items-center gap-2 mb-3">
                <ShieldAlert className="w-5 h-5 text-amber-600" />
                <h4 className="font-semibold text-amber-800">Vulnerability Assessment</h4>
              </div>
              <div className="flex flex-wrap gap-2">
                {vulnerabilityOptions.map((opt) => (
                  <button key={opt.value} type="button" onClick={() => toggleVulnerability(opt.value)}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                      formData.vulnerability_reasons.includes(opt.value)
                        ? 'bg-amber-500 text-white'
                        : 'bg-white text-amber-700 border border-amber-300 hover:bg-amber-100'
                    }`}>
                    {opt.label}
                  </button>
                ))}
              </div>
              {formData.is_vulnerable && (
                <p className="text-xs text-amber-700 mt-2 font-medium">
                  Fee exemption will be automatically applied
                </p>
              )}
            </div>

            <div className="flex gap-3">
              <button type="submit" className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-5 py-2.5 rounded-xl font-medium transition-colors">
                <Plus className="w-4 h-4" /> Register Client
              </button>
              <button type="button" onClick={() => setShowForm(false)} className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium transition-colors">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search clients by name, phone, or condition..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none text-sm"
          />
        </div>
        <select value={filterMilestone} onChange={(e) => setFilterMilestone(e.target.value)}
          className="px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none text-sm">
          <option value="all">All Milestones</option>
          {MILESTONE_STAGES.map(s => <option key={s} value={s}>{MILESTONE_LABELS[s]}</option>)}
        </select>
        <select value={filterVulnerable} onChange={(e) => setFilterVulnerable(e.target.value)}
          className="px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none text-sm">
          <option value="all">All Clients</option>
          <option value="yes">Vulnerable</option>
          <option value="no">Non-Vulnerable</option>
        </select>
      </div>

      {/* Client List */}
      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="w-8 h-8 border-3 border-teal-200 border-t-teal-600 rounded-full animate-spin" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredClients.map((client) => (
            <div key={client.id}
              onClick={() => openClientDetail(client)}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-all cursor-pointer group">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className={`w-11 h-11 rounded-full flex items-center justify-center text-white font-bold text-sm ${
                    client.gender === 'Female' ? 'bg-pink-500' : client.gender === 'Male' ? 'bg-blue-500' : 'bg-slate-500'
                  }`}>
                    {client.full_name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                  </div>
                  <div>
                    <h4 className="font-semibold text-slate-900 group-hover:text-teal-700 transition-colors">{client.full_name}</h4>
                    <p className="text-xs text-slate-500">{client.gender} {client.date_of_birth ? `· ${getAge(client.date_of_birth)}y` : ''}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {client.is_vulnerable && (
                    <span className="bg-amber-100 text-amber-700 text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                      <Shield className="w-3 h-3" /> Vulnerable
                    </span>
                  )}
                </div>
              </div>
              <div className="space-y-1.5 text-sm">
                {client.phone && (
                  <div className="flex items-center gap-2 text-slate-500">
                    <Phone className="w-3.5 h-3.5" /> {client.phone}
                  </div>
                )}
                {client.ear_condition && (
                  <p className="text-xs text-slate-500 truncate">Condition: {client.ear_condition}</p>
                )}
              </div>
              <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between">
                <MilestoneBadge milestone={client.milestone} />
                <div className="flex items-center gap-1 text-slate-400">
                  <Camera className="w-3.5 h-3.5" />
                  <Ear className="w-3.5 h-3.5" />
                </div>
              </div>
            </div>
          ))}
          {filteredClients.length === 0 && (
            <div className="col-span-full text-center py-12">
              <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-500">No clients found</p>
            </div>
          )}
        </div>
      )}

      {/* Client Detail Modal */}
      {showDetail && selectedClient && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setShowDetail(false)}>
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            {/* Modal Header */}
            <div className="p-6 border-b border-slate-100">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center text-white font-bold ${
                    selectedClient.gender === 'Female' ? 'bg-pink-500' : selectedClient.gender === 'Male' ? 'bg-blue-500' : 'bg-slate-500'
                  }`}>
                    {selectedClient.full_name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-slate-900">{selectedClient.full_name}</h3>
                    <div className="flex items-center gap-2 mt-0.5">
                      <MilestoneBadge milestone={selectedClient.milestone} />
                      {selectedClient.is_vulnerable && (
                        <span className="bg-amber-100 text-amber-700 text-[10px] font-bold px-2 py-0.5 rounded-full">Vulnerable</span>
                      )}
                    </div>
                  </div>
                </div>
                <button onClick={() => setShowDetail(false)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
              </div>

              {/* Tabs */}
              <div className="flex gap-1 mt-4 bg-slate-100 rounded-xl p-1">
                {[
                  { id: 'info' as const, label: 'Client Info', icon: <Users className="w-4 h-4" /> },
                  { id: 'ears' as const, label: 'Ear Images', icon: <Camera className="w-4 h-4" />, count: clientEarImages.length },
                  { id: 'milestone' as const, label: 'Milestones', icon: <ChevronRight className="w-4 h-4" /> },
                ].map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveDetailTab(tab.id)}
                    className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                      activeDetailTab === tab.id
                        ? 'bg-white text-teal-700 shadow-sm'
                        : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    {tab.icon}
                    {tab.label}
                    {tab.count !== undefined && tab.count > 0 && (
                      <span className="bg-teal-100 text-teal-700 text-[10px] font-bold px-1.5 py-0.5 rounded-full ml-1">
                        {tab.count}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-6">
              {/* Tab: Client Info */}
              {activeDetailTab === 'info' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <InfoItem label="Gender" value={selectedClient.gender || '-'} />
                    <InfoItem label="Date of Birth" value={selectedClient.date_of_birth ? new Date(selectedClient.date_of_birth).toLocaleDateString() : '-'} />
                    <InfoItem label="Phone" value={selectedClient.phone || '-'} />
                    <InfoItem label="Email" value={selectedClient.email || '-'} />
                    <InfoItem label="Address" value={selectedClient.address || '-'} />
                    <InfoItem label="Fee Exempt" value={selectedClient.fee_exempt ? 'Yes' : 'No'} />
                  </div>

                  <div>
                    <h4 className="font-semibold text-slate-900 mb-2">Hearing Information</h4>
                    <div className="bg-slate-50 rounded-xl p-4 space-y-2 text-sm">
                      <p><span className="font-medium text-slate-700">History:</span> {selectedClient.hearing_history || 'Not recorded'}</p>
                      <p><span className="font-medium text-slate-700">Condition:</span> {selectedClient.ear_condition || 'Not recorded'}</p>
                    </div>
                  </div>

                  {selectedClient.is_vulnerable && (
                    <div className="bg-amber-50 rounded-xl p-4 border border-amber-200">
                      <div className="flex items-center gap-2 mb-2">
                        <ShieldAlert className="w-5 h-5 text-amber-600" />
                        <h4 className="font-semibold text-amber-800">Vulnerability Flags</h4>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {selectedClient.vulnerability_reasons.map((r) => (
                          <span key={r} className="bg-amber-200 text-amber-800 text-xs font-medium px-2.5 py-1 rounded-full capitalize">
                            {r.replace('_', ' ')}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Tab: Ear Images */}
              {activeDetailTab === 'ears' && (
                <div className="space-y-6">
                  {/* Upload Component */}
                  <EarImageUpload
                    client={selectedClient}
                    existingImages={clientEarImages}
                    onUploadComplete={() => loadClientEarImages(selectedClient.id)}
                  />

                  {/* Image Gallery */}
                  {earImagesLoading ? (
                    <div className="flex items-center justify-center py-8">
                      <div className="w-6 h-6 border-2 border-teal-200 border-t-teal-600 rounded-full animate-spin" />
                    </div>
                  ) : clientEarImages.length > 0 ? (
                    <div>
                      <h4 className="font-semibold text-slate-900 mb-3 flex items-center gap-2">
                        <ImageIcon className="w-4 h-4 text-teal-600" />
                        All Ear Images ({clientEarImages.length})
                      </h4>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {clientEarImages.map((img, idx) => (
                          <div
                            key={img.id}
                            className="relative group rounded-xl overflow-hidden border border-slate-200 cursor-pointer hover:shadow-md transition-all"
                            onClick={() => { setViewerIndex(idx); setViewerOpen(true); }}
                          >
                            <div className="aspect-square bg-slate-100">
                              <img
                                src={img.image_url}
                                alt={`${img.ear_side} ear`}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                onError={(e) => { (e.target as HTMLImageElement).src = '/placeholder.svg'; }}
                              />
                            </div>
                            <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                            
                            {/* Ear Side Badge */}
                            <div className="absolute top-2 left-2">
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                img.ear_side === 'left' ? 'bg-blue-500 text-white' : 'bg-purple-500 text-white'
                              }`}>
                                {img.ear_side === 'left' ? 'L' : 'R'}
                              </span>
                            </div>

                            {/* Status Badge */}
                            <div className="absolute top-2 right-2">
                              {img.review_status === 'approved' && (
                                <div className="bg-green-500 text-white rounded-full p-0.5">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                </div>
                              )}
                              {img.review_status === 'flagged' && (
                                <div className="bg-red-500 text-white rounded-full p-0.5">
                                  <AlertTriangle className="w-3.5 h-3.5" />
                                </div>
                              )}
                              {img.review_status === 'pending' && (
                                <div className="bg-amber-500 text-white rounded-full p-0.5">
                                  <Clock className="w-3.5 h-3.5" />
                                </div>
                              )}
                              {img.review_status === 'reviewed' && (
                                <div className="bg-blue-500 text-white rounded-full p-0.5">
                                  <Eye className="w-3.5 h-3.5" />
                                </div>
                              )}
                            </div>

                            {/* Zoom Overlay */}
                            <div className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                              <div className="bg-white/90 backdrop-blur-sm rounded-lg p-1.5">
                                <ZoomIn className="w-4 h-4 text-slate-700" />
                              </div>
                            </div>

                            {/* Date */}
                            <div className="absolute bottom-2 left-2 opacity-0 group-hover:opacity-100 transition-opacity">
                              <span className="text-[10px] text-white font-medium bg-black/50 backdrop-blur-sm px-2 py-0.5 rounded-full">
                                {new Date(img.created_at).toLocaleDateString()}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Review Notes Summary */}
                      {clientEarImages.some(img => img.review_notes) && (
                        <div className="mt-4 space-y-2">
                          <h5 className="text-sm font-medium text-slate-700">Review Notes</h5>
                          {clientEarImages.filter(img => img.review_notes).map(img => (
                            <div key={img.id} className="bg-slate-50 rounded-lg p-3 text-sm">
                              <div className="flex items-center gap-2 mb-1">
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                  img.ear_side === 'left' ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'
                                }`}>
                                  {img.ear_side === 'left' ? 'Left' : 'Right'}
                                </span>
                                <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                                  img.review_status === 'approved' ? 'bg-green-100 text-green-700' :
                                  img.review_status === 'flagged' ? 'bg-red-100 text-red-700' :
                                  'bg-blue-100 text-blue-700'
                                }`}>
                                  {img.review_status}
                                </span>
                              </div>
                              <p className="text-slate-600">{img.review_notes}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-center py-6">
                      <Ear className="w-12 h-12 text-slate-200 mx-auto mb-2" />
                      <p className="text-slate-500 text-sm">No ear images uploaded yet</p>
                      <p className="text-slate-400 text-xs mt-1">Use the upload section above to capture ear photos</p>
                    </div>
                  )}
                </div>
              )}

              {/* Tab: Milestones */}
              {activeDetailTab === 'milestone' && (
                <div className="space-y-6">
                  <div>
                    <h4 className="font-semibold text-slate-900 mb-4">Care Milestone Tracker</h4>
                    <div className="space-y-3">
                      {MILESTONE_STAGES.map((stage, i) => {
                        const currentIdx = MILESTONE_STAGES.indexOf(selectedClient.milestone);
                        const isCompleted = i < currentIdx;
                        const isCurrent = stage === selectedClient.milestone;
                        const isNext = i === currentIdx + 1;
                        const canAdvance = isNext || (currentUser?.role === 'super_admin');

                        return (
                          <div
                            key={stage}
                            className={`flex items-center gap-4 p-3 rounded-xl transition-all ${
                              isCurrent ? 'bg-teal-50 border border-teal-200' :
                              isCompleted ? 'bg-green-50/50 border border-green-100' :
                              'bg-slate-50 border border-slate-100'
                            }`}
                          >
                            <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm flex-shrink-0 ${
                              isCompleted ? 'bg-green-500 text-white' :
                              isCurrent ? 'bg-teal-600 text-white' :
                              'bg-slate-200 text-slate-500'
                            }`}>
                              {isCompleted ? (
                                <CheckCircle2 className="w-5 h-5" />
                              ) : (
                                i + 1
                              )}
                            </div>
                            <div className="flex-1">
                              <p className={`text-sm font-semibold ${
                                isCurrent ? 'text-teal-800' :
                                isCompleted ? 'text-green-700' :
                                'text-slate-500'
                              }`}>
                                {MILESTONE_LABELS[stage]}
                              </p>
                              <p className="text-xs text-slate-400">
                                {isCompleted ? 'Completed' : isCurrent ? 'Current Stage' : 'Upcoming'}
                              </p>
                            </div>
                            {canAdvance && !isCompleted && !isCurrent && (
                              <button
                                onClick={() => handleUpdateMilestone(selectedClient.id, stage)}
                                className="text-xs font-medium px-3 py-1.5 rounded-lg bg-teal-100 text-teal-700 hover:bg-teal-200 transition-colors"
                              >
                                Advance
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-3 pt-6 mt-6 border-t border-slate-100">
                {(currentUser?.role === 'super_admin' || currentUser?.role === 'cfo') && (
                  <button onClick={() => handleDeleteClient(selectedClient.id)}
                    className="flex items-center gap-2 text-red-600 hover:bg-red-50 px-4 py-2 rounded-xl transition-colors text-sm font-medium">
                    <Trash2 className="w-4 h-4" /> Delete Client
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Ear Image Viewer */}
      {viewerOpen && clientEarImages.length > 0 && (
        <EarImageViewer
          images={clientEarImages}
          initialIndex={viewerIndex}
          onClose={() => setViewerOpen(false)}
          allUsers={allUsers}
        />
      )}
    </div>
  );
};

const MilestoneBadge: React.FC<{ milestone: string }> = ({ milestone }) => {
  const colors: Record<string, string> = {
    registration: 'bg-blue-100 text-blue-700',
    screening: 'bg-cyan-100 text-cyan-700',
    treatment: 'bg-teal-100 text-teal-700',
    testing: 'bg-emerald-100 text-emerald-700',
    fitting: 'bg-green-100 text-green-700',
    follow_up: 'bg-amber-100 text-amber-700',
    sign_language: 'bg-purple-100 text-purple-700',
    closed: 'bg-slate-100 text-slate-600',
  };
  return (
    <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${colors[milestone] || 'bg-slate-100 text-slate-600'}`}>
      {MILESTONE_LABELS[milestone] || milestone}
    </span>
  );
};

const InfoItem: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div>
    <p className="text-xs text-slate-500">{label}</p>
    <p className="font-medium text-slate-900">{value}</p>
  </div>
);

function getAge(dob: string): number {
  const birth = new Date(dob);
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  if (today.getMonth() < birth.getMonth() || (today.getMonth() === birth.getMonth() && today.getDate() < birth.getDate())) age--;
  return age;
}

export default ClientsView;
