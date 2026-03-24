import React, { useState, useEffect, useCallback } from 'react';
import { useAppContext } from '@/contexts/AppContext';
import { useLogoContext } from '@/contexts/LogoContext';
import { supabase } from '@/lib/supabase';
import { toast } from '@/components/ui/use-toast';
import { generateAudiogramPdf } from '@/lib/audiogramPdf';
import type { Audiogram, AudiogramPoint } from '@/types';
import {
  ClipboardCheck, Filter, Search, CheckCircle2, XCircle,
  Clock, Ear, Users, User as UserIcon, Smartphone, Monitor,
  ChevronDown, ChevronUp, Calendar, FileText, AlertTriangle,
  BarChart3, ArrowRight, RefreshCw, Shield, MessageSquare,
  Volume2, X, Printer, Download, Loader2
} from 'lucide-react';

const FREQUENCIES = [250, 500, 1000, 2000, 4000, 8000];
const FREQ_LABELS = ['250', '500', '1k', '2k', '4k', '8k'];
const DB_LEVELS = [10, 20, 30, 40, 50, 60, 70, 80];

// Authorized reviewers
const REVIEWER_EMAIL = 'kkatebe@hotmail.com';

type StatusFilter = 'all' | 'pending' | 'approved' | 'rejected';
type TypeFilter = 'all' | 'self_test' | 'staff_assisted' | 'manual_upload' | 'professional';

const AudiogramReviewView: React.FC = () => {
  const { currentUser, allUsers, refreshData } = useAppContext();
  const { logoUrl } = useLogoContext();
  const [audiograms, setAudiograms] = useState<Audiogram[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('pending');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [processing, setProcessing] = useState<string | null>(null);
  const [printing, setPrinting] = useState<string | null>(null);

  // Access control
  const isAuthorized = currentUser?.role === 'super_admin' ||
    currentUser?.email?.toLowerCase() === REVIEWER_EMAIL;

  const loadAudiograms = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('audiograms')
        .select('*, clients(id, full_name, phone, email, gender, milestone, date_of_birth)')
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Load error:', error);
        toast({ title: 'Error', description: 'Could not load audiograms.', variant: 'destructive' });
      } else if (data) {
        setAudiograms(data as Audiogram[]);
      }
    } catch (err) {
      console.error('Fetch error:', err);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAuthorized) {
      loadAudiograms();
    }
  }, [isAuthorized, loadAudiograms]);

  // Filter audiograms
  const filtered = audiograms.filter(a => {
    if (statusFilter !== 'all' && a.status !== statusFilter) return false;
    if (typeFilter !== 'all' && a.test_type !== typeFilter) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const clientName = (a.clients?.full_name || '').toLowerCase();
      const conductedBy = (a.conducted_by_name || '').toLowerCase();
      if (!clientName.includes(q) && !conductedBy.includes(q)) return false;
    }
    return true;
  });

  // Stats
  const totalPending = audiograms.filter(a => a.status === 'pending').length;
  const totalApproved = audiograms.filter(a => a.status === 'approved').length;
  const totalRejected = audiograms.filter(a => a.status === 'rejected').length;
  const selfTests = audiograms.filter(a => a.test_type === 'self_test').length;
  const assistedTests = audiograms.filter(a => a.test_type === 'staff_assisted').length;

  const getHearingLevel = (avgDb: number): { label: string; color: string; bg: string } => {
    if (avgDb <= 20) return { label: 'Normal', color: 'text-green-700', bg: 'bg-green-50 border-green-200' };
    if (avgDb <= 40) return { label: 'Mild Loss', color: 'text-amber-700', bg: 'bg-amber-50 border-amber-200' };
    if (avgDb <= 55) return { label: 'Moderate', color: 'text-orange-700', bg: 'bg-orange-50 border-orange-200' };
    if (avgDb <= 70) return { label: 'Mod. Severe', color: 'text-red-600', bg: 'bg-red-50 border-red-200' };
    return { label: 'Severe', color: 'text-red-800', bg: 'bg-red-100 border-red-300' };
  };

  // PDF Print handler
  const handlePrintReport = async (audiogram: Audiogram) => {
    setPrinting(audiogram.id);
    try {
      // Get the reviewer name if the audiogram has been reviewed
      let reviewerName: string | undefined;
      if (audiogram.approved_by) {
        const reviewer = allUsers.find(u => u.id === audiogram.approved_by);
        reviewerName = reviewer?.full_name || undefined;
      }

      await generateAudiogramPdf({
        audiogram,
        logoUrl,
        reviewerName,
      });

      toast({
        title: 'Report Generated',
        description: `Audiogram report for ${audiogram.clients?.full_name || 'client'} has been downloaded as PDF.`,
      });
    } catch (err) {
      console.error('PDF generation error:', err);
      toast({
        title: 'PDF Error',
        description: 'Could not generate the audiogram report. Please try again.',
        variant: 'destructive',
      });
    }
    setPrinting(null);
  };

  const handleApprove = async (audiogram: Audiogram) => {
    if (!currentUser) return;
    setProcessing(audiogram.id);

    try {
      const notes = reviewNotes[audiogram.id] || '';

      // 1. Update audiogram status
      const { error: updateError } = await supabase
        .from('audiograms')
        .update({
          status: 'approved',
          approved_by: currentUser.id,
          approved_at: new Date().toISOString(),
          review_notes: notes || null,
        })
        .eq('id', audiogram.id);

      if (updateError) throw updateError;

      // 2. Update client milestone to 'testing' if still in earlier stages
      if (audiogram.clients) {
        const earlyStages = ['registration', 'screening', 'treatment'];
        if (earlyStages.includes(audiogram.clients.milestone)) {
          await supabase
            .from('clients')
            .update({ milestone: 'testing' })
            .eq('id', audiogram.client_id);
        }
      }

      // 3. Auto-schedule follow-up appointment (7 days from now)
      const followUpDate = new Date();
      followUpDate.setDate(followUpDate.getDate() + 7);
      const dateStr = followUpDate.toISOString().split('T')[0];

      const { error: apptError } = await supabase
        .from('appointments')
        .insert({
          client_id: audiogram.client_id,
          staff_id: currentUser.id,
          date: dateStr,
          time: '09:00',
          type: 'Audiogram Follow-up',
          notes: `Follow-up appointment for audiogram review (${audiogram.test_type === 'staff_assisted' ? 'Staff-Assisted' : 'Self-Test'}). ${notes ? `Review notes: ${notes}` : ''}`.trim(),
          status: 'scheduled',
        });

      if (apptError) {
        console.error('Appointment error:', apptError);
      }

      // 4. Notify the client (if they have a user account)
      if (audiogram.clients?.email) {
        const { data: clientUser } = await supabase
          .from('users')
          .select('id')
          .eq('email', audiogram.clients.email)
          .single();

        if (clientUser) {
          await supabase.from('notifications').insert({
            user_id: clientUser.id,
            title: 'Audiogram Approved',
            message: `Your hearing test has been reviewed and approved by ${currentUser.full_name}. A follow-up appointment has been scheduled for ${followUpDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}.${notes ? ` Notes: ${notes}` : ''}`,
            type: 'audiogram_approved',
            is_read: false,
          });
        }
      }

      // 5. Notify staff who conducted the test (if staff-assisted)
      if (audiogram.conducted_by && audiogram.conducted_by !== currentUser.id) {
        await supabase.from('notifications').insert({
          user_id: audiogram.conducted_by,
          title: 'Audiogram Approved',
          message: `The hearing test you conducted for ${audiogram.clients?.full_name || 'a client'} has been approved by ${currentUser.full_name}. Follow-up scheduled for ${followUpDate.toLocaleDateString()}.`,
          type: 'audiogram_approved',
          is_read: false,
        });
      }

      toast({
        title: 'Audiogram Approved',
        description: `${audiogram.clients?.full_name}'s audiogram has been approved. Follow-up appointment scheduled for ${followUpDate.toLocaleDateString()}.`,
      });

      // Refresh data
      await loadAudiograms();
      refreshData();
      setExpandedId(null);
      setReviewNotes(prev => { const n = { ...prev }; delete n[audiogram.id]; return n; });
    } catch (err) {
      console.error('Approve error:', err);
      toast({ title: 'Error', description: 'Could not approve audiogram.', variant: 'destructive' });
    }

    setProcessing(null);
  };

  const handleReject = async (audiogram: Audiogram) => {
    if (!currentUser) return;
    const notes = reviewNotes[audiogram.id] || '';

    if (!notes.trim()) {
      toast({
        title: 'Notes Required',
        description: 'Please provide a reason for rejecting this audiogram.',
        variant: 'destructive',
      });
      return;
    }

    setProcessing(audiogram.id);

    try {
      const { error: updateError } = await supabase
        .from('audiograms')
        .update({
          status: 'rejected',
          approved_by: currentUser.id,
          rejected_at: new Date().toISOString(),
          review_notes: notes,
        })
        .eq('id', audiogram.id);

      if (updateError) throw updateError;

      // Notify client
      if (audiogram.clients?.email) {
        const { data: clientUser } = await supabase
          .from('users')
          .select('id')
          .eq('email', audiogram.clients.email)
          .single();

        if (clientUser) {
          await supabase.from('notifications').insert({
            user_id: clientUser.id,
            title: 'Audiogram Review Update',
            message: `Your hearing test has been reviewed by ${currentUser.full_name}. A retest may be needed. Notes: ${notes}`,
            type: 'audiogram_rejected',
            is_read: false,
          });
        }
      }

      // Notify staff who conducted the test
      if (audiogram.conducted_by && audiogram.conducted_by !== currentUser.id) {
        await supabase.from('notifications').insert({
          user_id: audiogram.conducted_by,
          title: 'Audiogram Rejected',
          message: `The hearing test you conducted for ${audiogram.clients?.full_name || 'a client'} has been rejected by ${currentUser.full_name}. Reason: ${notes}`,
          type: 'audiogram_rejected',
          is_read: false,
        });
      }

      toast({
        title: 'Audiogram Rejected',
        description: `${audiogram.clients?.full_name}'s audiogram has been rejected with notes.`,
      });

      await loadAudiograms();
      refreshData();
      setExpandedId(null);
      setReviewNotes(prev => { const n = { ...prev }; delete n[audiogram.id]; return n; });
    } catch (err) {
      console.error('Reject error:', err);
      toast({ title: 'Error', description: 'Could not reject audiogram.', variant: 'destructive' });
    }

    setProcessing(null);
  };

  // Access denied
  if (!isAuthorized) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center max-w-md">
          <div className="w-16 h-16 rounded-2xl bg-red-50 flex items-center justify-center mx-auto mb-4">
            <Shield className="w-8 h-8 text-red-500" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 mb-2">Access Restricted</h2>
          <p className="text-slate-500 text-sm">
            The Audiogram Review & Approval panel is only accessible to Kingstone Katebe and super administrators.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-teal-200 border-t-teal-600 rounded-full animate-spin mx-auto" />
          <p className="mt-4 text-slate-500">Loading audiograms for review...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-indigo-600 via-purple-600 to-violet-700 rounded-2xl p-6 lg:p-8 text-white relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/3" />
        <div className="absolute bottom-0 left-1/4 w-48 h-48 bg-white/5 rounded-full translate-y-1/2" />
        <div className="relative z-10">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
                  <ClipboardCheck className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h1 className="text-2xl lg:text-3xl font-bold">Audiogram Review & Approval</h1>
                  <p className="text-indigo-200 text-sm">
                    Reviewer: {currentUser?.full_name}
                  </p>
                </div>
              </div>
            </div>
            <button
              onClick={loadAudiograms}
              className="flex items-center gap-2 bg-white/20 hover:bg-white/30 backdrop-blur-sm text-white px-4 py-2.5 rounded-xl font-medium transition-colors text-sm"
            >
              <RefreshCw className="w-4 h-4" />
              Refresh
            </button>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-6">
            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3 border border-white/10">
              <div className="flex items-center gap-2 mb-1">
                <Clock className="w-4 h-4 text-amber-300" />
                <span className="text-xs text-white/70">Pending</span>
              </div>
              <p className="text-2xl font-bold text-white">{totalPending}</p>
            </div>
            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3 border border-white/10">
              <div className="flex items-center gap-2 mb-1">
                <CheckCircle2 className="w-4 h-4 text-green-300" />
                <span className="text-xs text-white/70">Approved</span>
              </div>
              <p className="text-2xl font-bold text-white">{totalApproved}</p>
            </div>
            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3 border border-white/10">
              <div className="flex items-center gap-2 mb-1">
                <XCircle className="w-4 h-4 text-red-300" />
                <span className="text-xs text-white/70">Rejected</span>
              </div>
              <p className="text-2xl font-bold text-white">{totalRejected}</p>
            </div>
            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3 border border-white/10">
              <div className="flex items-center gap-2 mb-1">
                <Smartphone className="w-4 h-4 text-violet-300" />
                <span className="text-xs text-white/70">Self-Tests</span>
              </div>
              <p className="text-2xl font-bold text-white">{selfTests}</p>
            </div>
            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3 border border-white/10">
              <div className="flex items-center gap-2 mb-1">
                <Users className="w-4 h-4 text-cyan-300" />
                <span className="text-xs text-white/70">Staff-Assisted</span>
              </div>
              <p className="text-2xl font-bold text-white">{assistedTests}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
        <div className="flex flex-col lg:flex-row gap-4">
          {/* Search */}
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by client name or staff name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            />
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-400" />
            <div className="flex gap-1 bg-slate-100 rounded-xl p-1">
              {(['all', 'pending', 'approved', 'rejected'] as StatusFilter[]).map((s) => (
                <button
                  key={s}
                  onClick={() => setStatusFilter(s)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors capitalize ${
                    statusFilter === s
                      ? 'bg-white text-indigo-700 shadow-sm'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {s}
                  {s === 'pending' && totalPending > 0 && (
                    <span className="ml-1 bg-amber-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full">
                      {totalPending}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Type Filter */}
          <div className="flex gap-1 bg-slate-100 rounded-xl p-1">
            {([
              { value: 'all', label: 'All Types' },
              { value: 'self_test', label: 'Self-Test' },
              { value: 'staff_assisted', label: 'Assisted' },
            ] as { value: TypeFilter; label: string }[]).map((t) => (
              <button
                key={t.value}
                onClick={() => setTypeFilter(t.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  typeFilter === t.value
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">
          Showing <span className="font-semibold text-slate-700">{filtered.length}</span> audiogram{filtered.length !== 1 ? 's' : ''}
        </p>
      </div>

      {/* Audiogram List */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-sm">
          <div className="w-16 h-16 rounded-2xl bg-slate-50 flex items-center justify-center mx-auto mb-4">
            <BarChart3 className="w-8 h-8 text-slate-300" />
          </div>
          <h3 className="text-lg font-semibold text-slate-900 mb-1">No Audiograms Found</h3>
          <p className="text-sm text-slate-500">
            {statusFilter === 'pending'
              ? 'No pending audiograms to review. All caught up!'
              : 'No audiograms match your current filters.'
            }
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((audiogram) => (
            <AudiogramCard
              key={audiogram.id}
              audiogram={audiogram}
              isExpanded={expandedId === audiogram.id}
              onToggle={() => setExpandedId(expandedId === audiogram.id ? null : audiogram.id)}
              reviewNotes={reviewNotes[audiogram.id] || ''}
              onNotesChange={(val) => setReviewNotes(prev => ({ ...prev, [audiogram.id]: val }))}
              onApprove={() => handleApprove(audiogram)}
              onReject={() => handleReject(audiogram)}
              onPrintReport={() => handlePrintReport(audiogram)}
              processing={processing === audiogram.id}
              printing={printing === audiogram.id}
              getHearingLevel={getHearingLevel}
              currentUser={currentUser}
              allUsers={allUsers}
            />
          ))}
        </div>
      )}
    </div>
  );
};

// ─── Audiogram Card Component ───
interface AudiogramCardProps {
  audiogram: Audiogram;
  isExpanded: boolean;
  onToggle: () => void;
  reviewNotes: string;
  onNotesChange: (val: string) => void;
  onApprove: () => void;
  onReject: () => void;
  onPrintReport: () => void;
  processing: boolean;
  printing: boolean;
  getHearingLevel: (db: number) => { label: string; color: string; bg: string };
  currentUser: any;
  allUsers: any[];
}

const AudiogramCard: React.FC<AudiogramCardProps> = ({
  audiogram, isExpanded, onToggle, reviewNotes, onNotesChange,
  onApprove, onReject, onPrintReport, processing, printing, getHearingLevel, currentUser, allUsers,
}) => {
  const avgRight = audiogram.right_ear_data?.length > 0
    ? Math.round(audiogram.right_ear_data.reduce((s, p) => s + p.decibel, 0) / audiogram.right_ear_data.length)
    : 0;
  const avgLeft = audiogram.left_ear_data?.length > 0
    ? Math.round(audiogram.left_ear_data.reduce((s, p) => s + p.decibel, 0) / audiogram.left_ear_data.length)
    : 0;

  const rightLevel = getHearingLevel(avgRight);
  const leftLevel = getHearingLevel(avgLeft);

  const approverName = audiogram.approved_by
    ? allUsers.find(u => u.id === audiogram.approved_by)?.full_name || 'Unknown'
    : null;

  const statusColors: Record<string, string> = {
    pending: 'bg-amber-100 text-amber-700 border-amber-200',
    approved: 'bg-green-100 text-green-700 border-green-200',
    rejected: 'bg-red-100 text-red-700 border-red-200',
  };

  const testTypeColors: Record<string, string> = {
    self_test: 'bg-violet-100 text-violet-700',
    staff_assisted: 'bg-teal-100 text-teal-700',
    manual_upload: 'bg-blue-100 text-blue-700',
    professional: 'bg-indigo-100 text-indigo-700',
  };

  const testTypeLabels: Record<string, string> = {
    self_test: 'Self-Test',
    staff_assisted: 'Staff-Assisted',
    manual_upload: 'Manual Upload',
    professional: 'Professional',
  };

  return (
    <div className={`bg-white rounded-2xl border shadow-sm transition-all ${
      isExpanded ? 'border-indigo-300 shadow-md ring-1 ring-indigo-100' : 'border-slate-200 hover:border-slate-300'
    }`}>
      {/* Summary Row */}
      <button
        onClick={onToggle}
        className="w-full flex items-center gap-4 p-4 lg:p-5 text-left"
      >
        {/* Client Avatar */}
        <div className={`w-11 h-11 rounded-full flex items-center justify-center text-white font-bold text-sm flex-shrink-0 ${
          audiogram.clients?.gender === 'Female' ? 'bg-pink-500' :
          audiogram.clients?.gender === 'Male' ? 'bg-blue-500' : 'bg-slate-500'
        }`}>
          {audiogram.clients?.full_name?.split(' ').map(n => n[0]).join('').slice(0, 2) || '??'}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="font-semibold text-slate-900 truncate">
              {audiogram.clients?.full_name || 'Unknown Client'}
            </h4>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${testTypeColors[audiogram.test_type] || 'bg-slate-100 text-slate-600'}`}>
              {testTypeLabels[audiogram.test_type] || audiogram.test_type}
            </span>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${statusColors[audiogram.status]}`}>
              {audiogram.status.toUpperCase()}
            </span>
          </div>
          <div className="flex items-center gap-3 mt-1 text-xs text-slate-500 flex-wrap">
            <span className="flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              {new Date(audiogram.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
              {' '}
              {new Date(audiogram.created_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
            </span>
            {audiogram.conducted_by_name && (
              <span className="flex items-center gap-1 text-teal-600">
                <UserIcon className="w-3 h-3" />
                By: {audiogram.conducted_by_name}
              </span>
            )}
            <span className="flex items-center gap-1">
              R: <span className={rightLevel.color}>{avgRight}dB ({rightLevel.label})</span>
            </span>
            <span className="flex items-center gap-1">
              L: <span className={leftLevel.color}>{avgLeft}dB ({leftLevel.label})</span>
            </span>
          </div>
        </div>

        {/* Expand Icon */}
        <div className="flex-shrink-0 text-slate-400">
          {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
        </div>
      </button>

      {/* Expanded Detail */}
      {isExpanded && (
        <div className="border-t border-slate-100 p-4 lg:p-6 space-y-6">

          {/* ─── Print Report Button Bar ─── */}
          <div className="flex items-center justify-between bg-gradient-to-r from-slate-50 to-indigo-50 rounded-xl p-3 border border-slate-200">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-indigo-100 flex items-center justify-center">
                <FileText className="w-4 h-4 text-indigo-600" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-800">Audiogram Report</p>
                <p className="text-[11px] text-slate-500">Download as PDF for client records or physical filing</p>
              </div>
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onPrintReport();
              }}
              disabled={printing}
              className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl font-semibold transition-all text-sm shadow-md hover:shadow-lg disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {printing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Printer className="w-4 h-4" />
                  Print Report
                </>
              )}
            </button>
          </div>

          {/* Hearing Summary */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className={`rounded-xl p-4 border ${rightLevel.bg}`}>
              <div className="flex items-center gap-2 mb-2">
                <Ear className="w-5 h-5 text-blue-600" />
                <h5 className="font-bold text-slate-800">Right Ear</h5>
              </div>
              <p className={`text-xl font-bold ${rightLevel.color}`}>{rightLevel.label}</p>
              <p className="text-sm text-slate-600 mt-0.5">Average threshold: {avgRight} dB HL</p>
              <div className="mt-2 flex flex-wrap gap-1">
                {(audiogram.right_ear_data || []).map((p, i) => (
                  <span key={i} className="text-[10px] bg-white/80 border border-slate-200 px-1.5 py-0.5 rounded">
                    {p.frequency >= 1000 ? `${p.frequency / 1000}k` : p.frequency}Hz: {p.decibel}dB
                  </span>
                ))}
              </div>
            </div>
            <div className={`rounded-xl p-4 border ${leftLevel.bg}`}>
              <div className="flex items-center gap-2 mb-2">
                <Ear className="w-5 h-5 text-purple-600" />
                <h5 className="font-bold text-slate-800">Left Ear</h5>
              </div>
              <p className={`text-xl font-bold ${leftLevel.color}`}>{leftLevel.label}</p>
              <p className="text-sm text-slate-600 mt-0.5">Average threshold: {avgLeft} dB HL</p>
              <div className="mt-2 flex flex-wrap gap-1">
                {(audiogram.left_ear_data || []).map((p, i) => (
                  <span key={i} className="text-[10px] bg-white/80 border border-slate-200 px-1.5 py-0.5 rounded">
                    {p.frequency >= 1000 ? `${p.frequency / 1000}k` : p.frequency}Hz: {p.decibel}dB
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Audiogram Chart */}
          <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
            <h5 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-indigo-600" />
              Audiogram Chart
            </h5>
            <div className="relative" style={{ height: '220px' }}>
              <svg viewBox="0 0 620 220" className="w-full h-full">
                {/* Grid lines */}
                {DB_LEVELS.map((db, i) => (
                  <g key={db}>
                    <line x1="60" y1={20 + i * 25} x2="590" y2={20 + i * 25} stroke="#e2e8f0" strokeWidth="1" />
                    <text x="50" y={25 + i * 25} textAnchor="end" fontSize="10" fill="#94a3b8">{db}dB</text>
                  </g>
                ))}
                {FREQUENCIES.map((f, i) => (
                  <g key={f}>
                    <line x1={85 + i * 95} y1="10" x2={85 + i * 95} y2="200" stroke="#e2e8f0" strokeWidth="1" />
                    <text x={85 + i * 95} y="215" textAnchor="middle" fontSize="10" fill="#94a3b8">{FREQ_LABELS[i]}Hz</text>
                  </g>
                ))}
                {/* Normal hearing zone */}
                <rect x="60" y="20" width="530" height="50" fill="#dcfce7" opacity="0.3" />
                <text x="65" y="55" fontSize="8" fill="#86efac">Normal</text>

                {/* Right ear line */}
                {(audiogram.right_ear_data || []).length > 1 && (
                  <polyline
                    points={(audiogram.right_ear_data || []).map((p, i) => {
                      const dbIdx = DB_LEVELS.indexOf(p.decibel);
                      const y = dbIdx >= 0 ? 20 + dbIdx * 25 : 20 + ((p.decibel - 10) / 10) * 25;
                      return `${85 + i * 95},${y}`;
                    }).join(' ')}
                    fill="none" stroke="#3b82f6" strokeWidth="2.5"
                  />
                )}
                {(audiogram.right_ear_data || []).map((p, i) => {
                  const dbIdx = DB_LEVELS.indexOf(p.decibel);
                  const y = dbIdx >= 0 ? 20 + dbIdx * 25 : 20 + ((p.decibel - 10) / 10) * 25;
                  return (
                    <circle key={`r-${i}`} cx={85 + i * 95} cy={y} r="7" fill="#3b82f6" stroke="white" strokeWidth="2.5" />
                  );
                })}

                {/* Left ear line */}
                {(audiogram.left_ear_data || []).length > 1 && (
                  <polyline
                    points={(audiogram.left_ear_data || []).map((p, i) => {
                      const dbIdx = DB_LEVELS.indexOf(p.decibel);
                      const y = dbIdx >= 0 ? 20 + dbIdx * 25 : 20 + ((p.decibel - 10) / 10) * 25;
                      return `${85 + i * 95},${y}`;
                    }).join(' ')}
                    fill="none" stroke="#9333ea" strokeWidth="2.5" strokeDasharray="6,3"
                  />
                )}
                {(audiogram.left_ear_data || []).map((p, i) => {
                  const dbIdx = DB_LEVELS.indexOf(p.decibel);
                  const y = dbIdx >= 0 ? 20 + dbIdx * 25 : 20 + ((p.decibel - 10) / 10) * 25;
                  return (
                    <g key={`l-${i}`}>
                      <line x1={79 + i * 95} y1={y - 6} x2={91 + i * 95} y2={y + 6} stroke="#9333ea" strokeWidth="2.5" />
                      <line x1={91 + i * 95} y1={y - 6} x2={79 + i * 95} y2={y + 6} stroke="#9333ea" strokeWidth="2.5" />
                    </g>
                  );
                })}
              </svg>
            </div>
            <div className="flex items-center justify-center gap-6 mt-2">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-blue-500" />
                <span className="text-xs text-slate-500">Right Ear (O)</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-purple-500" />
                <span className="text-xs text-slate-500">Left Ear (X)</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-1 bg-green-300 rounded" />
                <span className="text-xs text-slate-500">Normal Range</span>
              </div>
            </div>
          </div>

          {/* Test Metadata */}
          <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
            <h5 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
              <FileText className="w-4 h-4 text-slate-500" />
              Test Details
            </h5>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
              <div>
                <p className="text-xs text-slate-500">Client</p>
                <p className="font-medium text-slate-900">{audiogram.clients?.full_name || 'Unknown'}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Test Type</p>
                <p className="font-medium text-slate-900 capitalize">{audiogram.test_type.replace('_', ' ')}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Date & Time</p>
                <p className="font-medium text-slate-900">
                  {new Date(audiogram.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  {' '}
                  {new Date(audiogram.created_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Client Phone</p>
                <p className="font-medium text-slate-900">{audiogram.clients?.phone || 'N/A'}</p>
              </div>
              {audiogram.conducted_by_name && (
                <div>
                  <p className="text-xs text-slate-500">Conducted By</p>
                  <p className="font-medium text-teal-700">{audiogram.conducted_by_name}</p>
                </div>
              )}
              {audiogram.device_info && (
                <div className="col-span-2">
                  <p className="text-xs text-slate-500">Device Info</p>
                  <p className="font-medium text-slate-900 text-xs">{audiogram.device_info}</p>
                </div>
              )}
              {audiogram.notes && (
                <div className="col-span-2 lg:col-span-4">
                  <p className="text-xs text-slate-500">Test Notes</p>
                  <p className="font-medium text-slate-700 text-sm">{audiogram.notes}</p>
                </div>
              )}
            </div>
          </div>

          {/* Previous Review Info (if already reviewed) */}
          {audiogram.status !== 'pending' && (
            <div className={`rounded-xl p-4 border ${
              audiogram.status === 'approved' ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'
            }`}>
              <h5 className={`text-sm font-semibold mb-2 flex items-center gap-2 ${
                audiogram.status === 'approved' ? 'text-green-800' : 'text-red-800'
              }`}>
                {audiogram.status === 'approved' ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <XCircle className="w-4 h-4" />
                )}
                {audiogram.status === 'approved' ? 'Approved' : 'Rejected'}
              </h5>
              <div className="text-sm space-y-1">
                {approverName && (
                  <p className="text-slate-600">Reviewed by: <span className="font-medium text-slate-800">{approverName}</span></p>
                )}
                {audiogram.approved_at && (
                  <p className="text-slate-600">
                    Date: <span className="font-medium text-slate-800">
                      {new Date(audiogram.approved_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
                    </span>
                  </p>
                )}
                {audiogram.rejected_at && (
                  <p className="text-slate-600">
                    Date: <span className="font-medium text-slate-800">
                      {new Date(audiogram.rejected_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
                    </span>
                  </p>
                )}
                {audiogram.review_notes && (
                  <p className="text-slate-600">Notes: <span className="font-medium text-slate-800">{audiogram.review_notes}</span></p>
                )}
              </div>
            </div>
          )}

          {/* Review Actions (only for pending) */}
          {audiogram.status === 'pending' && (
            <div className="space-y-4">
              {/* Notes Input */}
              <div>
                <label className="text-sm font-medium text-slate-700 mb-1.5 flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-slate-400" />
                  Review Notes
                  <span className="text-xs text-slate-400 font-normal">(required for rejection)</span>
                </label>
                <textarea
                  value={reviewNotes}
                  onChange={(e) => onNotesChange(e.target.value)}
                  placeholder="Add notes about this audiogram review..."
                  rows={3}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent resize-none"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  onClick={onApprove}
                  disabled={processing}
                  className="flex-1 flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-xl font-semibold transition-colors shadow-lg disabled:opacity-50"
                >
                  {processing ? (
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <>
                      <CheckCircle2 className="w-5 h-5" />
                      Approve & Schedule Follow-up
                    </>
                  )}
                </button>
                <button
                  onClick={onReject}
                  disabled={processing}
                  className="flex-1 flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 text-white px-6 py-3 rounded-xl font-semibold transition-colors shadow-lg disabled:opacity-50"
                >
                  {processing ? (
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <>
                      <XCircle className="w-5 h-5" />
                      Reject with Notes
                    </>
                  )}
                </button>
              </div>

              {/* Info about auto-scheduling */}
              <div className="bg-blue-50 rounded-xl p-3 border border-blue-200">
                <div className="flex items-start gap-2">
                  <Calendar className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-blue-700">
                    <span className="font-semibold">Auto-scheduling:</span> When approved, a follow-up appointment will automatically be created for 7 days from today. The client will be notified.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ─── Print Report Info Footer ─── */}
          <div className="bg-indigo-50 rounded-xl p-3 border border-indigo-200">
            <div className="flex items-start gap-2">
              <Printer className="w-4 h-4 text-indigo-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-indigo-700">
                  <span className="font-semibold">Print Report:</span> Generate a professional PDF report containing the client's audiogram chart, hearing level assessment, test details, and review status. The report includes the ZAHDIP logo header and can be given to clients or filed in physical records.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AudiogramReviewView;
