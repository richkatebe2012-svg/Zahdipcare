import React, { useState, useEffect, useCallback } from 'react';
import { useAppContext } from '@/contexts/AppContext';
import { supabase } from '@/lib/supabase';
import { toast } from '@/components/ui/use-toast';
import type { Client, Audiogram, AudiogramPoint, Fitting } from '@/types';
import {
  HEARING_AID_CATALOG, EAR_MOLD_TYPES, FREQUENCIES, FREQ_LABELS,
  calculateRecommendedGain, getHearingLevelLabel,
} from '@/components/fittings/FittingConstants';
import type { CatalogItem } from '@/components/fittings/FittingConstants';
import {
  Ear, Search, Users, User as UserIcon, CheckCircle2, Clock, XCircle,
  ChevronDown, ChevronUp, Calendar, FileText, BarChart3, ArrowRight,
  RefreshCw, Shield, Loader2, Plus, Settings, Volume2, Headphones,
  Package, Wrench, ClipboardList, Save, AlertTriangle, ArrowLeft,
  Filter, Eye, Edit3, Trash2, CalendarPlus
} from 'lucide-react';

type TabView = 'new-fitting' | 'my-fittings' | 'catalog';

const HearingAidFittingView: React.FC = () => {
  const { currentUser, allUsers, refreshData, setActiveView } = useAppContext();
  const [activeTab, setActiveTab] = useState<TabView>('new-fitting');
  const [loading, setLoading] = useState(true);

  // Client & Audiogram selection
  const [clients, setClients] = useState<Client[]>([]);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [clientSearch, setClientSearch] = useState('');
  const [approvedAudiograms, setApprovedAudiograms] = useState<Audiogram[]>([]);
  const [selectedAudiogram, setSelectedAudiogram] = useState<Audiogram | null>(null);

  // Fitting form
  const [rightAidId, setRightAidId] = useState('');
  const [leftAidId, setLeftAidId] = useState('');
  const [rightMold, setRightMold] = useState('');
  const [leftMold, setLeftMold] = useState('');
  const [rightGains, setRightGains] = useState<{ frequency: number; gain: number; target: number }[]>([]);
  const [leftGains, setLeftGains] = useState<{ frequency: number; gain: number; target: number }[]>([]);
  const [fittingNotes, setFittingNotes] = useState('');
  const [clientFeedback, setClientFeedback] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [followUpNotes, setFollowUpNotes] = useState('');
  const [rightSerial, setRightSerial] = useState('');
  const [leftSerial, setLeftSerial] = useState('');
  const [saving, setSaving] = useState(false);

  // Existing fittings
  const [fittings, setFittings] = useState<any[]>([]);
  const [expandedFitting, setExpandedFitting] = useState<string | null>(null);

  // Step tracking
  const [step, setStep] = useState(1); // 1: Client, 2: Audiogram, 3: Hearing Aids, 4: Gains, 5: Molds & Notes, 6: Review

  const isAuthorized = currentUser?.role === 'super_admin' ||
    currentUser?.role === 'audiology_technician' ||
    currentUser?.role === 'hear_care_assistant' ||
    currentUser?.role === 'program_manager';

  const loadClients = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from('clients')
      .select('*')
      .order('full_name');
    if (data) setClients(data);
    setLoading(false);
  }, []);

  const loadFittings = useCallback(async () => {
    const { data } = await supabase
      .from('fittings')
      .select('*, clients(id, full_name, phone, email, gender, milestone)')
      .order('created_at', { ascending: false });
    if (data) setFittings(data);
  }, []);

  useEffect(() => {
    if (isAuthorized) {
      loadClients();
      loadFittings();
    }
  }, [isAuthorized, loadClients, loadFittings]);

  const loadApprovedAudiograms = async (clientId: string) => {
    const { data } = await supabase
      .from('audiograms')
      .select('*')
      .eq('client_id', clientId)
      .eq('status', 'approved')
      .order('created_at', { ascending: false });
    if (data) setApprovedAudiograms(data as Audiogram[]);
  };

  const handleSelectClient = async (client: Client) => {
    setSelectedClient(client);
    setSelectedAudiogram(null);
    await loadApprovedAudiograms(client.id);
    setStep(2);
  };

  const handleSelectAudiogram = (audiogram: Audiogram) => {
    setSelectedAudiogram(audiogram);
    // Auto-calculate recommended gains
    const rGains = FREQUENCIES.map(f => {
      const point = (audiogram.right_ear_data || []).find(p => p.frequency === f);
      const db = point?.decibel || 0;
      const gain = calculateRecommendedGain(db);
      return { frequency: f, gain, target: gain };
    });
    const lGains = FREQUENCIES.map(f => {
      const point = (audiogram.left_ear_data || []).find(p => p.frequency === f);
      const db = point?.decibel || 0;
      const gain = calculateRecommendedGain(db);
      return { frequency: f, gain, target: gain };
    });
    setRightGains(rGains);
    setLeftGains(lGains);

    // Auto-suggest follow-up date (2 weeks from now)
    const fu = new Date();
    fu.setDate(fu.getDate() + 14);
    setFollowUpDate(fu.toISOString().split('T')[0]);

    setStep(3);
  };

  const handleSaveFitting = async () => {
    if (!currentUser || !selectedClient || !selectedAudiogram) return;

    const rightAid = HEARING_AID_CATALOG.find(a => a.id === rightAidId);
    const leftAid = HEARING_AID_CATALOG.find(a => a.id === leftAidId);

    if (!rightAidId && !leftAidId) {
      toast({ title: 'Missing Selection', description: 'Please select at least one hearing aid.', variant: 'destructive' });
      return;
    }

    setSaving(true);
    try {
      const fittingData = {
        client_id: selectedClient.id,
        audiogram_id: selectedAudiogram.id,
        fitted_by: currentUser.id,
        fitted_by_name: currentUser.full_name,
        right_ear_aid: rightAid ? {
          model: rightAid.model,
          manufacturer: rightAid.manufacturer,
          type: rightAid.type,
          serial_number: rightSerial || null,
          battery_type: rightAid.batteryType,
          warranty_months: rightAid.warrantyMonths,
        } : {},
        left_ear_aid: leftAid ? {
          model: leftAid.model,
          manufacturer: leftAid.manufacturer,
          type: leftAid.type,
          serial_number: leftSerial || null,
          battery_type: leftAid.batteryType,
          warranty_months: leftAid.warrantyMonths,
        } : {},
        right_ear_gains: rightGains,
        left_ear_gains: leftGains,
        right_ear_mold: rightMold || 'none',
        left_ear_mold: leftMold || 'none',
        fitting_notes: fittingNotes || null,
        client_feedback: clientFeedback || null,
        follow_up_date: followUpDate || null,
        follow_up_notes: followUpNotes || null,
        status: 'completed',
        completed_at: new Date().toISOString(),
      };

      const { error: insertError } = await supabase
        .from('fittings')
        .insert(fittingData);

      if (insertError) throw insertError;

      // Update client milestone to 'fitting'
      await supabase
        .from('clients')
        .update({ milestone: 'fitting' })
        .eq('id', selectedClient.id);

      // Schedule follow-up appointment if date provided
      if (followUpDate) {
        await supabase.from('appointments').insert({
          client_id: selectedClient.id,
          staff_id: currentUser.id,
          date: followUpDate,
          time: '09:00',
          type: 'Hearing Aid Fitting Follow-up',
          notes: followUpNotes || `Follow-up for hearing aid fitting. ${rightAid ? `Right: ${rightAid.model}` : ''} ${leftAid ? `Left: ${leftAid.model}` : ''}`.trim(),
          status: 'scheduled',
        });
      }

      // Notify reviewers (super_admin and Kingstone)
      const reviewerEmails = ['kkatebe@hotmail.com'];
      const reviewers = allUsers.filter(u =>
        u.role === 'super_admin' || reviewerEmails.includes(u.email?.toLowerCase() || '')
      );

      for (const reviewer of reviewers) {
        if (reviewer.id !== currentUser.id) {
          await supabase.from('notifications').insert({
            user_id: reviewer.id,
            title: 'Hearing Aid Fitting Completed',
            message: `${currentUser.full_name} has completed a hearing aid fitting for ${selectedClient.full_name}. ${rightAid ? `Right ear: ${rightAid.model} (${rightAid.type})` : 'Right ear: N/A'}. ${leftAid ? `Left ear: ${leftAid.model} (${leftAid.type})` : 'Left ear: N/A'}. ${followUpDate ? `Follow-up scheduled for ${new Date(followUpDate).toLocaleDateString()}.` : ''}`,
            type: 'fitting_completed',
            is_read: false,
          });
        }
      }

      // Notify client if they have a user account
      if (selectedClient.email) {
        const { data: clientUser } = await supabase
          .from('users')
          .select('id')
          .eq('email', selectedClient.email)
          .single();

        if (clientUser) {
          await supabase.from('notifications').insert({
            user_id: clientUser.id,
            title: 'Hearing Aid Fitted',
            message: `Your hearing aid fitting has been completed by ${currentUser.full_name}. ${followUpDate ? `A follow-up appointment has been scheduled for ${new Date(followUpDate).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}.` : ''} Please contact us if you experience any discomfort.`,
            type: 'fitting_completed',
            is_read: false,
          });
        }
      }

      toast({
        title: 'Fitting Saved',
        description: `Hearing aid fitting for ${selectedClient.full_name} has been completed and saved.`,
      });

      // Reset form
      resetForm();
      refreshData();
      await loadFittings();
      setActiveTab('my-fittings');
    } catch (err) {
      console.error('Save fitting error:', err);
      toast({ title: 'Error', description: 'Could not save fitting. Please try again.', variant: 'destructive' });
    }
    setSaving(false);
  };

  const resetForm = () => {
    setSelectedClient(null);
    setSelectedAudiogram(null);
    setRightAidId('');
    setLeftAidId('');
    setRightMold('');
    setLeftMold('');
    setRightGains([]);
    setLeftGains([]);
    setFittingNotes('');
    setClientFeedback('');
    setFollowUpDate('');
    setFollowUpNotes('');
    setRightSerial('');
    setLeftSerial('');
    setStep(1);
  };

  if (!isAuthorized) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center max-w-md">
          <div className="w-16 h-16 rounded-2xl bg-red-50 flex items-center justify-center mx-auto mb-4">
            <Shield className="w-8 h-8 text-red-500" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 mb-2">Access Restricted</h2>
          <p className="text-slate-500 text-sm">
            The Hearing Aid Fitting module is only accessible to audiology technicians and authorized staff.
          </p>
        </div>
      </div>
    );
  }

  const filteredClients = clients.filter(c => {
    if (!clientSearch) return true;
    const q = clientSearch.toLowerCase();
    return c.full_name.toLowerCase().includes(q) || (c.phone || '').includes(q) || (c.email || '').toLowerCase().includes(q);
  });

  const rightAid = HEARING_AID_CATALOG.find(a => a.id === rightAidId);
  const leftAid = HEARING_AID_CATALOG.find(a => a.id === leftAidId);

  const avgRight = selectedAudiogram?.right_ear_data?.length
    ? Math.round(selectedAudiogram.right_ear_data.reduce((s, p) => s + p.decibel, 0) / selectedAudiogram.right_ear_data.length)
    : 0;
  const avgLeft = selectedAudiogram?.left_ear_data?.length
    ? Math.round(selectedAudiogram.left_ear_data.reduce((s, p) => s + p.decibel, 0) / selectedAudiogram.left_ear_data.length)
    : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-700 rounded-2xl p-6 lg:p-8 text-white relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/3" />
        <div className="absolute bottom-0 left-1/4 w-48 h-48 bg-white/5 rounded-full translate-y-1/2" />
        <div className="relative z-10">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
                  <Headphones className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h1 className="text-2xl lg:text-3xl font-bold">Hearing Aid Fitting</h1>
                  <p className="text-emerald-200 text-sm">
                    Technician: {currentUser?.full_name}
                  </p>
                </div>
              </div>
            </div>
            <button
              onClick={() => { loadClients(); loadFittings(); }}
              className="flex items-center gap-2 bg-white/20 hover:bg-white/30 backdrop-blur-sm text-white px-4 py-2.5 rounded-xl font-medium transition-colors text-sm"
            >
              <RefreshCw className="w-4 h-4" />
              Refresh
            </button>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6">
            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3 border border-white/10">
              <div className="flex items-center gap-2 mb-1">
                <Package className="w-4 h-4 text-emerald-300" />
                <span className="text-xs text-white/70">Total Fittings</span>
              </div>
              <p className="text-2xl font-bold text-white">{fittings.length}</p>
            </div>
            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3 border border-white/10">
              <div className="flex items-center gap-2 mb-1">
                <CheckCircle2 className="w-4 h-4 text-green-300" />
                <span className="text-xs text-white/70">Completed</span>
              </div>
              <p className="text-2xl font-bold text-white">{fittings.filter(f => f.status === 'completed').length}</p>
            </div>
            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3 border border-white/10">
              <div className="flex items-center gap-2 mb-1">
                <Calendar className="w-4 h-4 text-cyan-300" />
                <span className="text-xs text-white/70">Follow-ups Due</span>
              </div>
              <p className="text-2xl font-bold text-white">
                {fittings.filter(f => f.follow_up_date && new Date(f.follow_up_date) >= new Date() && f.status !== 'closed').length}
              </p>
            </div>
            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3 border border-white/10">
              <div className="flex items-center gap-2 mb-1">
                <Users className="w-4 h-4 text-amber-300" />
                <span className="text-xs text-white/70">Eligible Clients</span>
              </div>
              <p className="text-2xl font-bold text-white">
                {clients.filter(c => ['testing', 'fitting'].includes(c.milestone)).length}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex border-b border-slate-200">
          {([
            { id: 'new-fitting' as TabView, label: 'New Fitting', icon: <Plus className="w-4 h-4" /> },
            { id: 'my-fittings' as TabView, label: 'Fitting Records', icon: <ClipboardList className="w-4 h-4" /> },
            { id: 'catalog' as TabView, label: 'Aid Catalog', icon: <Package className="w-4 h-4" /> },
          ]).map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-5 py-3.5 text-sm font-medium border-b-2 transition-colors ${
                activeTab === tab.id
                  ? 'border-teal-600 text-teal-700 bg-teal-50/50'
                  : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        <div className="p-4 lg:p-6">
          {activeTab === 'new-fitting' && (
            <NewFittingTab
              step={step}
              setStep={setStep}
              clients={filteredClients}
              clientSearch={clientSearch}
              setClientSearch={setClientSearch}
              selectedClient={selectedClient}
              approvedAudiograms={approvedAudiograms}
              selectedAudiogram={selectedAudiogram}
              onSelectClient={handleSelectClient}
              onSelectAudiogram={handleSelectAudiogram}
              rightAidId={rightAidId}
              setRightAidId={setRightAidId}
              leftAidId={leftAidId}
              setLeftAidId={setLeftAidId}
              rightGains={rightGains}
              setRightGains={setRightGains}
              leftGains={leftGains}
              setLeftGains={setLeftGains}
              rightMold={rightMold}
              setRightMold={setRightMold}
              leftMold={leftMold}
              setLeftMold={setLeftMold}
              fittingNotes={fittingNotes}
              setFittingNotes={setFittingNotes}
              clientFeedback={clientFeedback}
              setClientFeedback={setClientFeedback}
              followUpDate={followUpDate}
              setFollowUpDate={setFollowUpDate}
              followUpNotes={followUpNotes}
              setFollowUpNotes={setFollowUpNotes}
              rightSerial={rightSerial}
              setRightSerial={setRightSerial}
              leftSerial={leftSerial}
              setLeftSerial={setLeftSerial}
              onSave={handleSaveFitting}
              saving={saving}
              onReset={resetForm}
              avgRight={avgRight}
              avgLeft={avgLeft}
              loading={loading}
            />
          )}
          {activeTab === 'my-fittings' && (
            <FittingRecordsTab
              fittings={fittings}
              expandedFitting={expandedFitting}
              setExpandedFitting={setExpandedFitting}
              allUsers={allUsers}
            />
          )}
          {activeTab === 'catalog' && <CatalogTab />}
        </div>
      </div>
    </div>
  );
};

// ─── Step Progress Bar ───
const StepProgress: React.FC<{ step: number; setStep: (s: number) => void; maxStep: number }> = ({ step, setStep, maxStep }) => {
  const steps = [
    { num: 1, label: 'Client' },
    { num: 2, label: 'Audiogram' },
    { num: 3, label: 'Hearing Aids' },
    { num: 4, label: 'Gain Settings' },
    { num: 5, label: 'Molds & Notes' },
    { num: 6, label: 'Review' },
  ];

  return (
    <div className="flex items-center gap-1 mb-6 overflow-x-auto pb-2">
      {steps.map((s, i) => (
        <React.Fragment key={s.num}>
          <button
            onClick={() => s.num <= maxStep ? setStep(s.num) : null}
            disabled={s.num > maxStep}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
              step === s.num
                ? 'bg-teal-600 text-white shadow-md'
                : s.num < step
                ? 'bg-teal-100 text-teal-700 hover:bg-teal-200 cursor-pointer'
                : 'bg-slate-100 text-slate-400 cursor-not-allowed'
            }`}
          >
            <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
              step === s.num ? 'bg-white/20' : s.num < step ? 'bg-teal-200 text-teal-700' : 'bg-slate-200'
            }`}>
              {s.num < step ? <CheckCircle2 className="w-3.5 h-3.5" /> : s.num}
            </span>
            <span className="hidden sm:inline">{s.label}</span>
          </button>
          {i < steps.length - 1 && (
            <div className={`w-4 h-0.5 flex-shrink-0 ${s.num < step ? 'bg-teal-300' : 'bg-slate-200'}`} />
          )}
        </React.Fragment>
      ))}
    </div>
  );
};

// ─── New Fitting Tab ───
interface NewFittingTabProps {
  step: number;
  setStep: (s: number) => void;
  clients: Client[];
  clientSearch: string;
  setClientSearch: (s: string) => void;
  selectedClient: Client | null;
  approvedAudiograms: Audiogram[];
  selectedAudiogram: Audiogram | null;
  onSelectClient: (c: Client) => void;
  onSelectAudiogram: (a: Audiogram) => void;
  rightAidId: string;
  setRightAidId: (s: string) => void;
  leftAidId: string;
  setLeftAidId: (s: string) => void;
  rightGains: { frequency: number; gain: number; target: number }[];
  setRightGains: (g: { frequency: number; gain: number; target: number }[]) => void;
  leftGains: { frequency: number; gain: number; target: number }[];
  setLeftGains: (g: { frequency: number; gain: number; target: number }[]) => void;
  rightMold: string;
  setRightMold: (s: string) => void;
  leftMold: string;
  setLeftMold: (s: string) => void;
  fittingNotes: string;
  setFittingNotes: (s: string) => void;
  clientFeedback: string;
  setClientFeedback: (s: string) => void;
  followUpDate: string;
  setFollowUpDate: (s: string) => void;
  followUpNotes: string;
  setFollowUpNotes: (s: string) => void;
  rightSerial: string;
  setRightSerial: (s: string) => void;
  leftSerial: string;
  setLeftSerial: (s: string) => void;
  onSave: () => void;
  saving: boolean;
  onReset: () => void;
  avgRight: number;
  avgLeft: number;
  loading: boolean;
}

const NewFittingTab: React.FC<NewFittingTabProps> = (props) => {
  const {
    step, setStep, clients, clientSearch, setClientSearch,
    selectedClient, approvedAudiograms, selectedAudiogram,
    onSelectClient, onSelectAudiogram,
    rightAidId, setRightAidId, leftAidId, setLeftAidId,
    rightGains, setRightGains, leftGains, setLeftGains,
    rightMold, setRightMold, leftMold, setLeftMold,
    fittingNotes, setFittingNotes, clientFeedback, setClientFeedback,
    followUpDate, setFollowUpDate, followUpNotes, setFollowUpNotes,
    rightSerial, setRightSerial, leftSerial, setLeftSerial,
    onSave, saving, onReset, avgRight, avgLeft, loading,
  } = props;

  const maxStep = selectedAudiogram ? 6 : selectedClient ? 2 : 1;

  return (
    <div>
      <StepProgress step={step} setStep={setStep} maxStep={maxStep} />

      {/* Step 1: Select Client */}
      {step === 1 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold text-slate-900">Select Client</h3>
              <p className="text-sm text-slate-500">Choose a client with an approved audiogram</p>
            </div>
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by name, phone, or email..."
              value={clientSearch}
              onChange={(e) => setClientSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 text-teal-600 animate-spin" />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[500px] overflow-y-auto">
              {clients.filter(c => ['testing', 'fitting', 'follow_up', 'screening', 'treatment', 'registration'].includes(c.milestone)).map(client => (
                <button
                  key={client.id}
                  onClick={() => onSelectClient(client)}
                  className={`text-left p-4 rounded-xl border-2 transition-all hover:shadow-md ${
                    selectedClient?.id === client.id
                      ? 'border-teal-500 bg-teal-50 shadow-md'
                      : 'border-slate-200 hover:border-teal-300 bg-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm ${
                      client.gender === 'Female' ? 'bg-pink-500' : client.gender === 'Male' ? 'bg-blue-500' : 'bg-slate-500'
                    }`}>
                      {client.full_name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-slate-900 truncate">{client.full_name}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          client.milestone === 'testing' ? 'bg-emerald-100 text-emerald-700' :
                          client.milestone === 'fitting' ? 'bg-green-100 text-green-700' :
                          'bg-slate-100 text-slate-600'
                        }`}>
                          {client.milestone.replace('_', ' ').toUpperCase()}
                        </span>
                        {client.phone && <span className="text-xs text-slate-400">{client.phone}</span>}
                      </div>
                    </div>
                  </div>
                </button>
              ))}
              {clients.filter(c => ['testing', 'fitting', 'follow_up', 'screening', 'treatment', 'registration'].includes(c.milestone)).length === 0 && (
                <div className="col-span-2 text-center py-12 text-slate-500">
                  <Users className="w-10 h-10 mx-auto mb-3 text-slate-300" />
                  <p className="font-medium">No eligible clients found</p>
                  <p className="text-sm mt-1">Clients need an approved audiogram before fitting.</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Step 2: Select Audiogram */}
      {step === 2 && selectedClient && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <button onClick={() => setStep(1)} className="p-2 rounded-lg hover:bg-slate-100 text-slate-400">
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h3 className="text-lg font-bold text-slate-900">Select Approved Audiogram</h3>
              <p className="text-sm text-slate-500">for {selectedClient.full_name}</p>
            </div>
          </div>

          {approvedAudiograms.length === 0 ? (
            <div className="text-center py-12 bg-amber-50 rounded-xl border border-amber-200">
              <AlertTriangle className="w-10 h-10 mx-auto mb-3 text-amber-500" />
              <p className="font-semibold text-amber-800">No Approved Audiograms</p>
              <p className="text-sm text-amber-600 mt-1">This client doesn't have any approved audiograms yet.</p>
              <p className="text-xs text-amber-500 mt-2">An audiogram must be approved before a fitting can be created.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {approvedAudiograms.map(audiogram => {
                const aR = audiogram.right_ear_data?.length
                  ? Math.round(audiogram.right_ear_data.reduce((s, p) => s + p.decibel, 0) / audiogram.right_ear_data.length)
                  : 0;
                const aL = audiogram.left_ear_data?.length
                  ? Math.round(audiogram.left_ear_data.reduce((s, p) => s + p.decibel, 0) / audiogram.left_ear_data.length)
                  : 0;
                const rLevel = getHearingLevelLabel(aR);
                const lLevel = getHearingLevelLabel(aL);

                return (
                  <button
                    key={audiogram.id}
                    onClick={() => onSelectAudiogram(audiogram)}
                    className="w-full text-left p-4 rounded-xl border-2 border-slate-200 hover:border-teal-400 hover:shadow-md bg-white transition-all"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-green-600" />
                        <span className="text-sm font-semibold text-slate-900 capitalize">
                          {audiogram.test_type.replace('_', ' ')}
                        </span>
                        <span className="text-xs text-green-600 bg-green-50 px-2 py-0.5 rounded-full font-medium">Approved</span>
                      </div>
                      <span className="text-xs text-slate-500">
                        {new Date(audiogram.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                      </span>
                    </div>
                    <div className="flex gap-4 text-sm">
                      <span className={`${rLevel.color}`}>R: {aR}dB ({rLevel.label})</span>
                      <span className={`${lLevel.color}`}>L: {aL}dB ({lLevel.label})</span>
                    </div>
                    {audiogram.conducted_by_name && (
                      <p className="text-xs text-slate-400 mt-1">Conducted by: {audiogram.conducted_by_name}</p>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Step 3: Select Hearing Aids */}
      {step === 3 && selectedAudiogram && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <button onClick={() => setStep(2)} className="p-2 rounded-lg hover:bg-slate-100 text-slate-400">
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h3 className="text-lg font-bold text-slate-900">Select Hearing Aids</h3>
              <p className="text-sm text-slate-500">Choose models for each ear based on hearing loss</p>
            </div>
          </div>

          {/* Hearing level summary */}
          <div className="grid grid-cols-2 gap-3">
            <div className={`rounded-xl p-3 border ${getHearingLevelLabel(avgRight).bg}`}>
              <div className="flex items-center gap-2">
                <Ear className="w-4 h-4 text-blue-600" />
                <span className="text-sm font-semibold text-slate-800">Right Ear</span>
              </div>
              <p className={`text-lg font-bold ${getHearingLevelLabel(avgRight).color}`}>
                {avgRight}dB - {getHearingLevelLabel(avgRight).label}
              </p>
            </div>
            <div className={`rounded-xl p-3 border ${getHearingLevelLabel(avgLeft).bg}`}>
              <div className="flex items-center gap-2">
                <Ear className="w-4 h-4 text-purple-600" />
                <span className="text-sm font-semibold text-slate-800">Left Ear</span>
              </div>
              <p className={`text-lg font-bold ${getHearingLevelLabel(avgLeft).color}`}>
                {avgLeft}dB - {getHearingLevelLabel(avgLeft).label}
              </p>
            </div>
          </div>

          {/* Right Ear Aid Selection */}
          <div>
            <h4 className="text-sm font-bold text-blue-700 mb-2 flex items-center gap-2">
              <Ear className="w-4 h-4" /> Right Ear Hearing Aid
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {HEARING_AID_CATALOG.map(aid => (
                <button
                  key={`r-${aid.id}`}
                  onClick={() => setRightAidId(aid.id === rightAidId ? '' : aid.id)}
                  className={`text-left p-3 rounded-xl border-2 transition-all text-sm ${
                    rightAidId === aid.id
                      ? 'border-blue-500 bg-blue-50 shadow-md'
                      : 'border-slate-200 hover:border-blue-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">{aid.model}</span>
                    <span className="text-[10px] font-bold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">{aid.type}</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{aid.manufacturer} &middot; {aid.priceRange}</p>
                  <p className="text-xs text-slate-400 mt-1">{aid.features.slice(0, 3).join(', ')}</p>
                </button>
              ))}
            </div>
            {rightAidId && (
              <div className="mt-2">
                <label className="text-xs text-slate-500">Serial Number (optional)</label>
                <input
                  type="text"
                  value={rightSerial}
                  onChange={e => setRightSerial(e.target.value)}
                  placeholder="Enter serial number..."
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            )}
          </div>

          {/* Left Ear Aid Selection */}
          <div>
            <h4 className="text-sm font-bold text-purple-700 mb-2 flex items-center gap-2">
              <Ear className="w-4 h-4" /> Left Ear Hearing Aid
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {HEARING_AID_CATALOG.map(aid => (
                <button
                  key={`l-${aid.id}`}
                  onClick={() => setLeftAidId(aid.id === leftAidId ? '' : aid.id)}
                  className={`text-left p-3 rounded-xl border-2 transition-all text-sm ${
                    leftAidId === aid.id
                      ? 'border-purple-500 bg-purple-50 shadow-md'
                      : 'border-slate-200 hover:border-purple-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">{aid.model}</span>
                    <span className="text-[10px] font-bold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">{aid.type}</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{aid.manufacturer} &middot; {aid.priceRange}</p>
                  <p className="text-xs text-slate-400 mt-1">{aid.features.slice(0, 3).join(', ')}</p>
                </button>
              ))}
            </div>
            {leftAidId && (
              <div className="mt-2">
                <label className="text-xs text-slate-500">Serial Number (optional)</label>
                <input
                  type="text"
                  value={leftSerial}
                  onChange={e => setLeftSerial(e.target.value)}
                  placeholder="Enter serial number..."
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <button
              onClick={() => setStep(4)}
              disabled={!rightAidId && !leftAidId}
              className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-6 py-3 rounded-xl font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Next: Gain Settings
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Step 4: Gain Settings */}
      {step === 4 && selectedAudiogram && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <button onClick={() => setStep(3)} className="p-2 rounded-lg hover:bg-slate-100 text-slate-400">
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h3 className="text-lg font-bold text-slate-900">Gain Settings</h3>
              <p className="text-sm text-slate-500">Adjust gain per frequency (auto-calculated from audiogram using half-gain rule)</p>
            </div>
          </div>

          <div className="bg-blue-50 rounded-xl p-3 border border-blue-200">
            <div className="flex items-start gap-2">
              <Settings className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-blue-700">
                <span className="font-semibold">Auto-calculated:</span> Gains are pre-calculated using the NAL-NL2 simplified half-gain rule. Adjust as needed based on client comfort and real-ear measurements.
              </p>
            </div>
          </div>

          {/* Right Ear Gains */}
          {rightAidId && (
            <div className="bg-white rounded-xl border border-blue-200 p-4">
              <h4 className="text-sm font-bold text-blue-700 mb-3 flex items-center gap-2">
                <Ear className="w-4 h-4" /> Right Ear Gain (dB)
              </h4>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                {rightGains.map((g, i) => (
                  <div key={g.frequency} className="text-center">
                    <label className="text-xs text-slate-500 block mb-1">
                      {g.frequency >= 1000 ? `${g.frequency / 1000}kHz` : `${g.frequency}Hz`}
                    </label>
                    <div className="text-[10px] text-slate-400 mb-1">
                      Loss: {selectedAudiogram.right_ear_data?.find(p => p.frequency === g.frequency)?.decibel || 0}dB
                    </div>
                    <input
                      type="number"
                      value={g.gain}
                      onChange={e => {
                        const newGains = [...rightGains];
                        newGains[i] = { ...g, gain: parseInt(e.target.value) || 0 };
                        setRightGains(newGains);
                      }}
                      min={0}
                      max={80}
                      step={1}
                      className="w-full px-2 py-2 rounded-lg border border-blue-200 text-sm text-center font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <div className="text-[10px] text-blue-500 mt-0.5">Target: {g.target}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Left Ear Gains */}
          {leftAidId && (
            <div className="bg-white rounded-xl border border-purple-200 p-4">
              <h4 className="text-sm font-bold text-purple-700 mb-3 flex items-center gap-2">
                <Ear className="w-4 h-4" /> Left Ear Gain (dB)
              </h4>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                {leftGains.map((g, i) => (
                  <div key={g.frequency} className="text-center">
                    <label className="text-xs text-slate-500 block mb-1">
                      {g.frequency >= 1000 ? `${g.frequency / 1000}kHz` : `${g.frequency}Hz`}
                    </label>
                    <div className="text-[10px] text-slate-400 mb-1">
                      Loss: {selectedAudiogram.left_ear_data?.find(p => p.frequency === g.frequency)?.decibel || 0}dB
                    </div>
                    <input
                      type="number"
                      value={g.gain}
                      onChange={e => {
                        const newGains = [...leftGains];
                        newGains[i] = { ...g, gain: parseInt(e.target.value) || 0 };
                        setLeftGains(newGains);
                      }}
                      min={0}
                      max={80}
                      step={1}
                      className="w-full px-2 py-2 rounded-lg border border-purple-200 text-sm text-center font-semibold focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                    <div className="text-[10px] text-purple-500 mt-0.5">Target: {g.target}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Audiogram Chart Reference */}
          <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
            <h5 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-teal-600" />
              Audiogram Reference
            </h5>
            <MiniAudiogramChart audiogram={selectedAudiogram} />
          </div>

          <div className="flex justify-between">
            <button onClick={() => setStep(3)} className="flex items-center gap-2 text-slate-600 hover:text-slate-800 px-4 py-2 rounded-xl hover:bg-slate-100 transition-colors text-sm">
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
            <button
              onClick={() => setStep(5)}
              className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-6 py-3 rounded-xl font-semibold transition-colors"
            >
              Next: Molds & Notes
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Step 5: Ear Molds & Notes */}
      {step === 5 && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <button onClick={() => setStep(4)} className="p-2 rounded-lg hover:bg-slate-100 text-slate-400">
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h3 className="text-lg font-bold text-slate-900">Ear Molds, Notes & Follow-up</h3>
              <p className="text-sm text-slate-500">Select ear mold types and add fitting notes</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Right Ear Mold */}
            {rightAidId && (
              <div>
                <h4 className="text-sm font-bold text-blue-700 mb-2 flex items-center gap-2">
                  <Ear className="w-4 h-4" /> Right Ear Mold
                </h4>
                <div className="space-y-1.5 max-h-60 overflow-y-auto">
                  {EAR_MOLD_TYPES.map(mold => (
                    <button
                      key={`r-${mold.value}`}
                      onClick={() => setRightMold(mold.value)}
                      className={`w-full text-left p-2.5 rounded-lg border transition-all text-sm ${
                        rightMold === mold.value
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-slate-200 hover:border-blue-300'
                      }`}
                    >
                      <span className="font-medium text-slate-900">{mold.label}</span>
                      <p className="text-[11px] text-slate-500">{mold.description}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Left Ear Mold */}
            {leftAidId && (
              <div>
                <h4 className="text-sm font-bold text-purple-700 mb-2 flex items-center gap-2">
                  <Ear className="w-4 h-4" /> Left Ear Mold
                </h4>
                <div className="space-y-1.5 max-h-60 overflow-y-auto">
                  {EAR_MOLD_TYPES.map(mold => (
                    <button
                      key={`l-${mold.value}`}
                      onClick={() => setLeftMold(mold.value)}
                      className={`w-full text-left p-2.5 rounded-lg border transition-all text-sm ${
                        leftMold === mold.value
                          ? 'border-purple-500 bg-purple-50'
                          : 'border-slate-200 hover:border-purple-300'
                      }`}
                    >
                      <span className="font-medium text-slate-900">{mold.label}</span>
                      <p className="text-[11px] text-slate-500">{mold.description}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Fitting Notes */}
          <div>
            <label className="text-sm font-medium text-slate-700 mb-1.5 block">Fitting Notes</label>
            <textarea
              value={fittingNotes}
              onChange={e => setFittingNotes(e.target.value)}
              placeholder="Observations during fitting, adjustments made, comfort level..."
              rows={3}
              className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
            />
          </div>

          {/* Client Feedback */}
          <div>
            <label className="text-sm font-medium text-slate-700 mb-1.5 block">Client Feedback</label>
            <textarea
              value={clientFeedback}
              onChange={e => setClientFeedback(e.target.value)}
              placeholder="Client's initial reaction, comfort feedback, sound quality comments..."
              rows={2}
              className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
            />
          </div>

          {/* Follow-up Schedule */}
          <div className="bg-cyan-50 rounded-xl p-4 border border-cyan-200">
            <h4 className="text-sm font-bold text-cyan-800 mb-3 flex items-center gap-2">
              <CalendarPlus className="w-4 h-4" /> Follow-up Schedule
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-slate-500 block mb-1">Follow-up Date</label>
                <input
                  type="date"
                  value={followUpDate}
                  onChange={e => setFollowUpDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-cyan-200 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
              </div>
              <div>
                <label className="text-xs text-slate-500 block mb-1">Follow-up Notes</label>
                <input
                  type="text"
                  value={followUpNotes}
                  onChange={e => setFollowUpNotes(e.target.value)}
                  placeholder="Check comfort, adjust gains, etc."
                  className="w-full px-3 py-2 rounded-lg border border-cyan-200 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-between">
            <button onClick={() => setStep(4)} className="flex items-center gap-2 text-slate-600 hover:text-slate-800 px-4 py-2 rounded-xl hover:bg-slate-100 transition-colors text-sm">
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
            <button
              onClick={() => setStep(6)}
              className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-6 py-3 rounded-xl font-semibold transition-colors"
            >
              Review & Save
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Step 6: Review & Save */}
      {step === 6 && selectedClient && selectedAudiogram && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <button onClick={() => setStep(5)} className="p-2 rounded-lg hover:bg-slate-100 text-slate-400">
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h3 className="text-lg font-bold text-slate-900">Review Fitting</h3>
              <p className="text-sm text-slate-500">Confirm all details before saving</p>
            </div>
          </div>

          {/* Client Info */}
          <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
            <h4 className="text-sm font-bold text-slate-700 mb-2">Client</h4>
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm ${
                selectedClient.gender === 'Female' ? 'bg-pink-500' : 'bg-blue-500'
              }`}>
                {selectedClient.full_name.split(' ').map(n => n[0]).join('').slice(0, 2)}
              </div>
              <div>
                <p className="font-semibold text-slate-900">{selectedClient.full_name}</p>
                <p className="text-xs text-slate-500">{selectedClient.phone || 'No phone'} &middot; {selectedClient.email || 'No email'}</p>
              </div>
            </div>
          </div>

          {/* Audiogram Summary */}
          <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
            <h4 className="text-sm font-bold text-slate-700 mb-2">Audiogram</h4>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-xs text-slate-500">Right Ear:</span>
                <span className={`ml-1 font-semibold ${getHearingLevelLabel(avgRight).color}`}>
                  {avgRight}dB ({getHearingLevelLabel(avgRight).label})
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500">Left Ear:</span>
                <span className={`ml-1 font-semibold ${getHearingLevelLabel(avgLeft).color}`}>
                  {avgLeft}dB ({getHearingLevelLabel(avgLeft).label})
                </span>
              </div>
            </div>
          </div>

          {/* Hearing Aids */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {rightAidId && (
              <div className="bg-blue-50 rounded-xl p-4 border border-blue-200">
                <h4 className="text-sm font-bold text-blue-700 mb-2 flex items-center gap-2">
                  <Ear className="w-4 h-4" /> Right Ear Aid
                </h4>
                <p className="font-semibold text-slate-900">{HEARING_AID_CATALOG.find(a => a.id === rightAidId)?.model}</p>
                <p className="text-xs text-slate-500">{HEARING_AID_CATALOG.find(a => a.id === rightAidId)?.type} &middot; {HEARING_AID_CATALOG.find(a => a.id === rightAidId)?.manufacturer}</p>
                {rightSerial && <p className="text-xs text-slate-400 mt-1">S/N: {rightSerial}</p>}
                <p className="text-xs text-slate-500 mt-1">Mold: {EAR_MOLD_TYPES.find(m => m.value === rightMold)?.label || 'Not selected'}</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {rightGains.map(g => (
                    <span key={g.frequency} className="text-[10px] bg-white border border-blue-200 px-1.5 py-0.5 rounded">
                      {g.frequency >= 1000 ? `${g.frequency / 1000}k` : g.frequency}: +{g.gain}dB
                    </span>
                  ))}
                </div>
              </div>
            )}
            {leftAidId && (
              <div className="bg-purple-50 rounded-xl p-4 border border-purple-200">
                <h4 className="text-sm font-bold text-purple-700 mb-2 flex items-center gap-2">
                  <Ear className="w-4 h-4" /> Left Ear Aid
                </h4>
                <p className="font-semibold text-slate-900">{HEARING_AID_CATALOG.find(a => a.id === leftAidId)?.model}</p>
                <p className="text-xs text-slate-500">{HEARING_AID_CATALOG.find(a => a.id === leftAidId)?.type} &middot; {HEARING_AID_CATALOG.find(a => a.id === leftAidId)?.manufacturer}</p>
                {leftSerial && <p className="text-xs text-slate-400 mt-1">S/N: {leftSerial}</p>}
                <p className="text-xs text-slate-500 mt-1">Mold: {EAR_MOLD_TYPES.find(m => m.value === leftMold)?.label || 'Not selected'}</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {leftGains.map(g => (
                    <span key={g.frequency} className="text-[10px] bg-white border border-purple-200 px-1.5 py-0.5 rounded">
                      {g.frequency >= 1000 ? `${g.frequency / 1000}k` : g.frequency}: +{g.gain}dB
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Notes */}
          {(fittingNotes || clientFeedback) && (
            <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-2">
              {fittingNotes && (
                <div>
                  <span className="text-xs font-semibold text-slate-500">Fitting Notes:</span>
                  <p className="text-sm text-slate-700">{fittingNotes}</p>
                </div>
              )}
              {clientFeedback && (
                <div>
                  <span className="text-xs font-semibold text-slate-500">Client Feedback:</span>
                  <p className="text-sm text-slate-700">{clientFeedback}</p>
                </div>
              )}
            </div>
          )}

          {/* Follow-up */}
          {followUpDate && (
            <div className="bg-cyan-50 rounded-xl p-3 border border-cyan-200">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-cyan-600" />
                <span className="text-sm font-medium text-cyan-800">
                  Follow-up: {new Date(followUpDate).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
                </span>
              </div>
              {followUpNotes && <p className="text-xs text-cyan-600 mt-1 ml-6">{followUpNotes}</p>}
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              onClick={onSave}
              disabled={saving}
              className="flex-1 flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-3.5 rounded-xl font-semibold transition-colors shadow-lg disabled:opacity-50"
            >
              {saving ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Saving Fitting...
                </>
              ) : (
                <>
                  <Save className="w-5 h-5" />
                  Save Fitting & Notify Reviewer
                </>
              )}
            </button>
            <button
              onClick={onReset}
              disabled={saving}
              className="flex items-center justify-center gap-2 text-slate-600 hover:text-slate-800 px-6 py-3.5 rounded-xl font-medium border border-slate-200 hover:bg-slate-50 transition-colors"
            >
              <XCircle className="w-4 h-4" />
              Cancel
            </button>
          </div>

          <div className="bg-emerald-50 rounded-xl p-3 border border-emerald-200">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-emerald-700">
                <span className="font-semibold">On save:</span> The client's milestone will be updated to "Fitting", a follow-up appointment will be scheduled, and the reviewer (Kingstone Katebe) and super admins will be notified.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ─── Mini Audiogram Chart ───
const MiniAudiogramChart: React.FC<{ audiogram: Audiogram }> = ({ audiogram }) => {
  const DB_LEVELS = [10, 20, 30, 40, 50, 60, 70, 80];

  return (
    <div className="relative" style={{ height: '180px' }}>
      <svg viewBox="0 0 620 180" className="w-full h-full">
        {DB_LEVELS.map((db, i) => (
          <g key={db}>
            <line x1="60" y1={10 + i * 20} x2="590" y2={10 + i * 20} stroke="#e2e8f0" strokeWidth="1" />
            <text x="50" y={15 + i * 20} textAnchor="end" fontSize="9" fill="#94a3b8">{db}dB</text>
          </g>
        ))}
        {FREQUENCIES.map((f, i) => (
          <g key={f}>
            <line x1={85 + i * 95} y1="5" x2={85 + i * 95} y2="165" stroke="#e2e8f0" strokeWidth="1" />
            <text x={85 + i * 95} y="178" textAnchor="middle" fontSize="9" fill="#94a3b8">{FREQ_LABELS[i]}Hz</text>
          </g>
        ))}
        <rect x="60" y="10" width="530" height="40" fill="#dcfce7" opacity="0.3" />
        {(audiogram.right_ear_data || []).length > 1 && (
          <polyline
            points={(audiogram.right_ear_data || []).map((p, i) => {
              const y = 10 + ((p.decibel - 10) / 10) * 20;
              return `${85 + i * 95},${Math.max(10, Math.min(170, y))}`;
            }).join(' ')}
            fill="none" stroke="#3b82f6" strokeWidth="2"
          />
        )}
        {(audiogram.right_ear_data || []).map((p, i) => {
          const y = 10 + ((p.decibel - 10) / 10) * 20;
          return <circle key={`r-${i}`} cx={85 + i * 95} cy={Math.max(10, Math.min(170, y))} r="5" fill="#3b82f6" stroke="white" strokeWidth="2" />;
        })}
        {(audiogram.left_ear_data || []).length > 1 && (
          <polyline
            points={(audiogram.left_ear_data || []).map((p, i) => {
              const y = 10 + ((p.decibel - 10) / 10) * 20;
              return `${85 + i * 95},${Math.max(10, Math.min(170, y))}`;
            }).join(' ')}
            fill="none" stroke="#9333ea" strokeWidth="2" strokeDasharray="5,3"
          />
        )}
        {(audiogram.left_ear_data || []).map((p, i) => {
          const y = 10 + ((p.decibel - 10) / 10) * 20;
          return (
            <g key={`l-${i}`}>
              <line x1={80 + i * 95} y1={Math.max(10, Math.min(170, y)) - 5} x2={90 + i * 95} y2={Math.max(10, Math.min(170, y)) + 5} stroke="#9333ea" strokeWidth="2" />
              <line x1={90 + i * 95} y1={Math.max(10, Math.min(170, y)) - 5} x2={80 + i * 95} y2={Math.max(10, Math.min(170, y)) + 5} stroke="#9333ea" strokeWidth="2" />
            </g>
          );
        })}
      </svg>
      <div className="flex items-center justify-center gap-4 mt-1">
        <div className="flex items-center gap-1.5">
          <div className="w-2.5 h-2.5 rounded-full bg-blue-500" />
          <span className="text-[10px] text-slate-500">Right (O)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-2.5 h-2.5 rounded-full bg-purple-500" />
          <span className="text-[10px] text-slate-500">Left (X)</span>
        </div>
      </div>
    </div>
  );
};

// ─── Fitting Records Tab ───
const FittingRecordsTab: React.FC<{
  fittings: any[];
  expandedFitting: string | null;
  setExpandedFitting: (id: string | null) => void;
  allUsers: any[];
}> = ({ fittings, expandedFitting, setExpandedFitting, allUsers }) => {
  const [filterStatus, setFilterStatus] = useState<string>('all');

  const filtered = fittings.filter(f => {
    if (filterStatus !== 'all' && f.status !== filterStatus) return false;
    return true;
  });

  if (fittings.length === 0) {
    return (
      <div className="text-center py-16">
        <Package className="w-12 h-12 mx-auto mb-3 text-slate-300" />
        <h3 className="text-lg font-semibold text-slate-900">No Fittings Yet</h3>
        <p className="text-sm text-slate-500 mt-1">Create your first hearing aid fitting to see records here.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filter */}
      <div className="flex items-center gap-2">
        <Filter className="w-4 h-4 text-slate-400" />
        <div className="flex gap-1 bg-slate-100 rounded-xl p-1">
          {['all', 'completed', 'follow_up_scheduled', 'closed'].map(s => (
            <button
              key={s}
              onClick={() => setFilterStatus(s)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors capitalize ${
                filterStatus === s
                  ? 'bg-white text-teal-700 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {s === 'all' ? 'All' : s.replace('_', ' ')}
            </button>
          ))}
        </div>
        <span className="text-sm text-slate-500 ml-auto">{filtered.length} record{filtered.length !== 1 ? 's' : ''}</span>
      </div>

      {/* Records */}
      <div className="space-y-3">
        {filtered.map(fitting => {
          const isExpanded = expandedFitting === fitting.id;
          const rightAid = fitting.right_ear_aid || {};
          const leftAid = fitting.left_ear_aid || {};

          return (
            <div key={fitting.id} className={`bg-white rounded-xl border transition-all ${
              isExpanded ? 'border-teal-300 shadow-md' : 'border-slate-200 hover:border-slate-300'
            }`}>
              <button
                onClick={() => setExpandedFitting(isExpanded ? null : fitting.id)}
                className="w-full flex items-center gap-4 p-4 text-left"
              >
                <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm ${
                  fitting.clients?.gender === 'Female' ? 'bg-pink-500' : 'bg-blue-500'
                }`}>
                  {(fitting.clients?.full_name || '??').split(' ').map((n: string) => n[0]).join('').slice(0, 2)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-slate-900 truncate">{fitting.clients?.full_name || 'Unknown'}</span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      fitting.status === 'completed' ? 'bg-green-100 text-green-700' :
                      fitting.status === 'follow_up_scheduled' ? 'bg-cyan-100 text-cyan-700' :
                      fitting.status === 'closed' ? 'bg-slate-100 text-slate-600' :
                      'bg-amber-100 text-amber-700'
                    }`}>
                      {fitting.status.replace('_', ' ').toUpperCase()}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 mt-0.5 text-xs text-slate-500 flex-wrap">
                    <span>{new Date(fitting.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                    {rightAid.model && <span className="text-blue-600">R: {rightAid.model}</span>}
                    {leftAid.model && <span className="text-purple-600">L: {leftAid.model}</span>}
                    {fitting.fitted_by_name && <span>by {fitting.fitted_by_name}</span>}
                  </div>
                </div>
                {isExpanded ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
              </button>

              {isExpanded && (
                <div className="border-t border-slate-100 p-4 space-y-4">
                  {/* Hearing Aids */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {rightAid.model && (
                      <div className="bg-blue-50 rounded-xl p-3 border border-blue-200">
                        <h5 className="text-xs font-bold text-blue-700 mb-1">Right Ear Aid</h5>
                        <p className="font-semibold text-slate-900 text-sm">{rightAid.model}</p>
                        <p className="text-xs text-slate-500">{rightAid.type} &middot; {rightAid.manufacturer}</p>
                        {rightAid.serial_number && <p className="text-xs text-slate-400">S/N: {rightAid.serial_number}</p>}
                        <p className="text-xs text-slate-500 mt-1">Mold: {EAR_MOLD_TYPES.find(m => m.value === fitting.right_ear_mold)?.label || fitting.right_ear_mold}</p>
                        {(fitting.right_ear_gains || []).length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {(fitting.right_ear_gains as any[]).map((g: any) => (
                              <span key={g.frequency} className="text-[10px] bg-white border border-blue-200 px-1.5 py-0.5 rounded">
                                {g.frequency >= 1000 ? `${g.frequency / 1000}k` : g.frequency}: +{g.gain}dB
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                    {leftAid.model && (
                      <div className="bg-purple-50 rounded-xl p-3 border border-purple-200">
                        <h5 className="text-xs font-bold text-purple-700 mb-1">Left Ear Aid</h5>
                        <p className="font-semibold text-slate-900 text-sm">{leftAid.model}</p>
                        <p className="text-xs text-slate-500">{leftAid.type} &middot; {leftAid.manufacturer}</p>
                        {leftAid.serial_number && <p className="text-xs text-slate-400">S/N: {leftAid.serial_number}</p>}
                        <p className="text-xs text-slate-500 mt-1">Mold: {EAR_MOLD_TYPES.find(m => m.value === fitting.left_ear_mold)?.label || fitting.left_ear_mold}</p>
                        {(fitting.left_ear_gains || []).length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {(fitting.left_ear_gains as any[]).map((g: any) => (
                              <span key={g.frequency} className="text-[10px] bg-white border border-purple-200 px-1.5 py-0.5 rounded">
                                {g.frequency >= 1000 ? `${g.frequency / 1000}k` : g.frequency}: +{g.gain}dB
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Notes */}
                  {fitting.fitting_notes && (
                    <div className="bg-slate-50 rounded-xl p-3 border border-slate-200">
                      <span className="text-xs font-semibold text-slate-500">Fitting Notes:</span>
                      <p className="text-sm text-slate-700 mt-0.5">{fitting.fitting_notes}</p>
                    </div>
                  )}
                  {fitting.client_feedback && (
                    <div className="bg-slate-50 rounded-xl p-3 border border-slate-200">
                      <span className="text-xs font-semibold text-slate-500">Client Feedback:</span>
                      <p className="text-sm text-slate-700 mt-0.5">{fitting.client_feedback}</p>
                    </div>
                  )}
                  {fitting.follow_up_date && (
                    <div className="bg-cyan-50 rounded-xl p-3 border border-cyan-200">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-cyan-600" />
                        <span className="text-sm font-medium text-cyan-800">
                          Follow-up: {new Date(fitting.follow_up_date).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
                        </span>
                      </div>
                      {fitting.follow_up_notes && <p className="text-xs text-cyan-600 mt-1 ml-6">{fitting.follow_up_notes}</p>}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ─── Catalog Tab ───
const CatalogTab: React.FC = () => {
  const [selectedType, setSelectedType] = useState<string>('all');
  const types = ['all', 'BTE', 'RIC', 'ITE', 'CIC', 'Body-Worn'];

  const filtered = HEARING_AID_CATALOG.filter(a => selectedType === 'all' || a.type === selectedType);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold text-slate-900">Hearing Aid Catalog</h3>
          <p className="text-sm text-slate-500">{HEARING_AID_CATALOG.length} models available</p>
        </div>
        <div className="flex gap-1 bg-slate-100 rounded-xl p-1">
          {types.map(t => (
            <button
              key={t}
              onClick={() => setSelectedType(t)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                selectedType === t
                  ? 'bg-white text-teal-700 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {t === 'all' ? 'All' : t}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map(aid => (
          <div key={aid.id} className="bg-white rounded-xl border border-slate-200 p-5 hover:shadow-md transition-all">
            <div className="flex items-start justify-between mb-3">
              <div>
                <h4 className="font-bold text-slate-900">{aid.model}</h4>
                <p className="text-sm text-slate-500">{aid.manufacturer}</p>
              </div>
              <span className="text-xs font-bold bg-teal-100 text-teal-700 px-2.5 py-1 rounded-full">{aid.type}</span>
            </div>
            <p className="text-sm text-slate-600 mb-3">{aid.description}</p>
            <div className="flex flex-wrap gap-1.5 mb-3">
              {aid.features.map(f => (
                <span key={f} className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">{f}</span>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs text-slate-500">
              <div>
                <span className="font-semibold text-slate-700">Price:</span> {aid.priceRange}
              </div>
              <div>
                <span className="font-semibold text-slate-700">Battery:</span> {aid.batteryType}
              </div>
              <div>
                <span className="font-semibold text-slate-700">Warranty:</span> {aid.warrantyMonths} months
              </div>
              <div>
                <span className="font-semibold text-slate-700">Colors:</span> {aid.colors.join(', ')}
              </div>
            </div>
            <div className="mt-3 pt-3 border-t border-slate-100">
              <span className="text-[10px] font-semibold text-slate-400 uppercase">Suitable for:</span>
              <div className="flex gap-1 mt-1">
                {aid.suitableFor.map(s => (
                  <span key={s} className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    s === 'Mild' ? 'bg-green-100 text-green-700' :
                    s === 'Moderate' ? 'bg-amber-100 text-amber-700' :
                    s === 'Severe' || s === 'Moderately Severe' ? 'bg-red-100 text-red-700' :
                    'bg-red-200 text-red-800'
                  }`}>
                    {s}
                  </span>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default HearingAidFittingView;
