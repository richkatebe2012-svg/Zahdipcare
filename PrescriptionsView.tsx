import React, { useState, useEffect, useMemo } from 'react';
import { useAppContext } from '@/contexts/AppContext';
import { useLogoContext } from '@/contexts/LogoContext';
import { supabase } from '@/lib/supabase';
import { toast } from '@/components/ui/use-toast';
import { generatePrescriptionPdf } from '@/lib/prescriptionPdf';
import { logPrescriptionAudit } from '@/lib/prescriptionAudit';
import PrescriptionForm from '@/components/prescriptions/PrescriptionForm';
import PrescriptionDetail from '@/components/prescriptions/PrescriptionDetail';
import SignatureBadge from '@/components/signatures/SignatureBadge';
import type { Prescription, User } from '@/types';
import {
  Plus, Search, Filter, Stethoscope, FileText, ShieldCheck,
  Edit3, Package, Clock, ChevronDown, Pill, CalendarDays,
  AlertTriangle, Loader2, LayoutGrid, List, RefreshCw,
  User as UserIcon, Bug, ClipboardList, FileDown
} from 'lucide-react';

type ViewMode = 'list' | 'detail' | 'create' | 'edit';
type FilterStatus = 'all' | 'draft' | 'signed' | 'dispensed';
type SortField = 'created_at' | 'follow_up_date' | 'client_name';

const PrescriptionsView: React.FC = () => {
  const { currentUser } = useAppContext();
  const { logoUrl } = useLogoContext();
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [selectedPrescription, setSelectedPrescription] = useState<Prescription | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [sortField, setSortField] = useState<SortField>('created_at');
  const [layoutMode, setLayoutMode] = useState<'grid' | 'table'>('grid');
  const [showFilters, setShowFilters] = useState(false);
  const [exportingPdfId, setExportingPdfId] = useState<string | null>(null);

  useEffect(() => {
    loadPrescriptions();
  }, []);

  const loadPrescriptions = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('prescriptions')
      .select('*, clients(*)')
      .order('created_at', { ascending: false });

    if (data) {
      setPrescriptions(data as Prescription[]);
    }
    if (error) {
      toast({ title: 'Error', description: 'Failed to load prescriptions.', variant: 'destructive' });
    }
    setLoading(false);
  };

  const filteredPrescriptions = useMemo(() => {
    let result = [...prescriptions];

    // Filter by status
    if (filterStatus !== 'all') {
      result = result.filter(p => p.status === filterStatus);
    }

    // Search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(p =>
        (p.clients?.full_name || '').toLowerCase().includes(q) ||
        (p.diagnosis || '').toLowerCase().includes(q) ||
        (p.medication || '').toLowerCase().includes(q) ||
        (p.infection_assessment || '').toLowerCase().includes(q)
      );
    }

    // Sort
    result.sort((a, b) => {
      if (sortField === 'created_at') {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }
      if (sortField === 'follow_up_date') {
        const dateA = a.follow_up_date ? new Date(a.follow_up_date).getTime() : 0;
        const dateB = b.follow_up_date ? new Date(b.follow_up_date).getTime() : 0;
        return dateB - dateA;
      }
      if (sortField === 'client_name') {
        return (a.clients?.full_name || '').localeCompare(b.clients?.full_name || '');
      }
      return 0;
    });

    return result;
  }, [prescriptions, filterStatus, searchQuery, sortField]);

  const stats = useMemo(() => ({
    total: prescriptions.length,
    draft: prescriptions.filter(p => p.status === 'draft').length,
    signed: prescriptions.filter(p => p.status === 'signed').length,
    dispensed: prescriptions.filter(p => p.status === 'dispensed').length,
    followUpDue: prescriptions.filter(p =>
      p.follow_up_date &&
      new Date(p.follow_up_date) <= new Date(Date.now() + 7 * 86400000) &&
      new Date(p.follow_up_date) >= new Date() &&
      p.status !== 'dispensed'
    ).length,
  }), [prescriptions]);

  const handlePrescriptionSaved = (prescription: Prescription) => {
    if (viewMode === 'edit') {
      setPrescriptions(prev => prev.map(p => p.id === prescription.id ? prescription : p));
      setSelectedPrescription(prescription);
      setViewMode('detail');
    } else {
      setPrescriptions(prev => [prescription, ...prev]);
      setSelectedPrescription(prescription);
      setViewMode('detail');
    }
  };

  const handlePrescriptionUpdated = (prescription: Prescription) => {
    setPrescriptions(prev => prev.map(p => p.id === prescription.id ? prescription : p));
    setSelectedPrescription(prescription);
  };

  const openDetail = (prescription: Prescription) => {
    setSelectedPrescription(prescription);
    setViewMode('detail');
  };

  const handleQuickExportPdf = async (prescription: Prescription, e: React.MouseEvent) => {
    e.stopPropagation();
    setExportingPdfId(prescription.id);
    try {
      // Fetch prescriber
      let prescriber: User | null = null;
      if (prescription.prescribed_by) {
        const { data } = await supabase
          .from('users')
          .select('*')
          .eq('id', prescription.prescribed_by)
          .single();
        if (data) prescriber = data as User;
      }

      await generatePrescriptionPdf({
        prescription,
        prescriber,
        logoUrl,
      });

      toast({
        title: 'PDF Exported',
        description: `Prescription PDF for ${prescription.clients?.full_name || 'client'} downloaded.`,
      });

      // Log PDF export audit event
      if (currentUser) {
        logPrescriptionAudit({
          action: 'pdf_exported',
          prescriptionId: prescription.id,
          userId: currentUser.id,
          userName: currentUser.full_name,
          userRole: currentUser.role,
          metadata: {
            client_name: prescription.clients?.full_name || 'Unknown',
            status: prescription.status,
            export_source: 'prescriptions_list',
          },
          notes: `Quick PDF export from prescriptions list by ${currentUser.full_name}`,
        });
      }
    } catch (err) {
      console.error('PDF export error:', err);
      toast({
        title: 'Export Failed',
        description: 'Could not generate the PDF.',
        variant: 'destructive',
      });
    } finally {
      setExportingPdfId(null);
    }
  };


  const statusConfig: Record<string, { label: string; color: string; bgColor: string; icon: React.ReactNode }> = {
    draft: { label: 'Draft', color: 'text-amber-700', bgColor: 'bg-amber-100 border-amber-200', icon: <Edit3 className="w-3 h-3" /> },
    signed: { label: 'Signed', color: 'text-emerald-700', bgColor: 'bg-emerald-100 border-emerald-200', icon: <ShieldCheck className="w-3 h-3" /> },
    dispensed: { label: 'Dispensed', color: 'text-blue-700', bgColor: 'bg-blue-100 border-blue-200', icon: <Package className="w-3 h-3" /> },
  };

  // Show form modals
  if (viewMode === 'create') {
    return (
      <>
        <PrescriptionForm
          onClose={() => setViewMode('list')}
          onSaved={handlePrescriptionSaved}
        />
        {renderListView()}
      </>
    );
  }

  if (viewMode === 'edit' && selectedPrescription) {
    return (
      <>
        <PrescriptionForm
          onClose={() => setViewMode('detail')}
          onSaved={handlePrescriptionSaved}
          editPrescription={selectedPrescription}
        />
        {renderDetailView()}
      </>
    );
  }

  if (viewMode === 'detail' && selectedPrescription) {
    return renderDetailView();
  }

  return renderListView();

  function renderDetailView() {
    return (
      <PrescriptionDetail
        prescription={selectedPrescription!}
        onBack={() => { setViewMode('list'); setSelectedPrescription(null); }}
        onUpdated={handlePrescriptionUpdated}
        onEdit={() => setViewMode('edit')}
      />
    );
  }

  function renderListView() {
    return (
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center">
                <FileText className="w-5 h-5 text-white" />
              </div>
              Prescriptions
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Manage, sign, and export patient prescriptions
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={loadPrescriptions}
              className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50 text-sm font-medium transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={() => setViewMode('create')}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-medium text-sm transition-all shadow-lg shadow-blue-200"
            >
              <Plus className="w-4 h-4" />
              New Prescription
            </button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {[
            { label: 'Total', value: stats.total, color: 'bg-slate-50 border-slate-200 text-slate-700', icon: <FileText className="w-5 h-5 text-slate-400" />, filter: 'all' as FilterStatus },
            { label: 'Draft', value: stats.draft, color: 'bg-amber-50 border-amber-200 text-amber-700', icon: <Edit3 className="w-5 h-5 text-amber-500" />, filter: 'draft' as FilterStatus },
            { label: 'Signed', value: stats.signed, color: 'bg-emerald-50 border-emerald-200 text-emerald-700', icon: <ShieldCheck className="w-5 h-5 text-emerald-500" />, filter: 'signed' as FilterStatus },
            { label: 'Dispensed', value: stats.dispensed, color: 'bg-blue-50 border-blue-200 text-blue-700', icon: <Package className="w-5 h-5 text-blue-500" />, filter: 'dispensed' as FilterStatus },
            { label: 'Follow-up Due', value: stats.followUpDue, color: 'bg-red-50 border-red-200 text-red-700', icon: <CalendarDays className="w-5 h-5 text-red-500" />, filter: 'all' as FilterStatus },
          ].map((stat) => (
            <button
              key={stat.label}
              onClick={() => setFilterStatus(stat.filter)}
              className={`p-4 rounded-xl border ${stat.color} text-left transition-all hover:shadow-md ${
                filterStatus === stat.filter && stat.filter !== 'all' ? 'ring-2 ring-offset-1 ring-blue-400' : ''
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                {stat.icon}
              </div>
              <p className="text-2xl font-bold">{stat.value}</p>
              <p className="text-xs font-medium opacity-70">{stat.label}</p>
            </button>
          ))}
        </div>

        {/* Search & Filters Bar */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
          <div className="flex items-center gap-3 flex-wrap">
            {/* Search */}
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by client, diagnosis, medication..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none text-sm bg-slate-50"
              />
            </div>

            {/* Status Filter */}
            <div className="relative">
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value as FilterStatus)}
                className="appearance-none pl-3 pr-9 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              >
                <option value="all">All Status</option>
                <option value="draft">Draft</option>
                <option value="signed">Signed</option>
                <option value="dispensed">Dispensed</option>
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
            </div>

            {/* Sort */}
            <div className="relative">
              <select
                value={sortField}
                onChange={(e) => setSortField(e.target.value as SortField)}
                className="appearance-none pl-3 pr-9 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              >
                <option value="created_at">Newest First</option>
                <option value="follow_up_date">Follow-up Date</option>
                <option value="client_name">Client Name</option>
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
            </div>

            {/* Layout Toggle */}
            <div className="flex items-center bg-slate-100 rounded-xl p-1">
              <button
                onClick={() => setLayoutMode('grid')}
                className={`p-2 rounded-lg transition-colors ${layoutMode === 'grid' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-400 hover:text-slate-600'}`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setLayoutMode('table')}
                className={`p-2 rounded-lg transition-colors ${layoutMode === 'table' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-400 hover:text-slate-600'}`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>

          {filterStatus !== 'all' && (
            <div className="mt-3 flex items-center gap-2">
              <span className="text-xs text-slate-500">Filtered:</span>
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${statusConfig[filterStatus]?.bgColor} ${statusConfig[filterStatus]?.color}`}>
                {statusConfig[filterStatus]?.icon}
                {statusConfig[filterStatus]?.label}
              </span>
              <button
                onClick={() => setFilterStatus('all')}
                className="text-xs text-blue-600 hover:text-blue-800 font-medium ml-1"
              >
                Clear
              </button>
            </div>
          )}
        </div>

        {/* Loading State */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="text-center">
              <Loader2 className="w-8 h-8 text-blue-600 animate-spin mx-auto" />
              <p className="text-sm text-slate-500 mt-3">Loading prescriptions...</p>
            </div>
          </div>
        ) : filteredPrescriptions.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-sm">
            <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-4">
              <FileText className="w-8 h-8 text-slate-400" />
            </div>
            <h3 className="text-lg font-semibold text-slate-900 mb-1">
              {searchQuery || filterStatus !== 'all' ? 'No matching prescriptions' : 'No prescriptions yet'}
            </h3>
            <p className="text-sm text-slate-500 mb-4">
              {searchQuery || filterStatus !== 'all'
                ? 'Try adjusting your search or filters.'
                : 'Create your first prescription to get started.'
              }
            </p>
            {!searchQuery && filterStatus === 'all' && (
              <button
                onClick={() => setViewMode('create')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm transition-colors"
              >
                <Plus className="w-4 h-4" />
                Create Prescription
              </button>
            )}
          </div>
        ) : layoutMode === 'grid' ? (
          /* Grid View */
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredPrescriptions.map((prescription) => {
              const status = statusConfig[prescription.status] || statusConfig.draft;
              const isOverdue = prescription.follow_up_date &&
                new Date(prescription.follow_up_date) < new Date() &&
                prescription.status !== 'dispensed';
              const isExporting = exportingPdfId === prescription.id;

              return (
                <div
                  key={prescription.id}
                  className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-lg hover:border-blue-200 transition-all text-left group overflow-hidden"
                >
                  {/* Clickable card body */}
                  <button
                    onClick={() => openDetail(prescription)}
                    className="w-full text-left"
                  >
                    {/* Card Header */}
                    <div className="px-5 pt-5 pb-3">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center text-blue-700 font-bold text-sm group-hover:bg-blue-600 group-hover:text-white transition-colors">
                            {prescription.clients?.full_name?.charAt(0) || '?'}
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-slate-900 group-hover:text-blue-700 transition-colors">
                              {prescription.clients?.full_name || 'Unknown Client'}
                            </p>
                            <p className="text-xs text-slate-400">
                              {new Date(prescription.created_at).toLocaleDateString('en-US', {
                                month: 'short', day: 'numeric', year: 'numeric',
                              })}
                            </p>
                          </div>
                        </div>
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${status.bgColor} ${status.color}`}>
                          {status.icon}
                          {status.label}
                        </span>
                      </div>

                      {/* Diagnosis */}
                      {prescription.diagnosis && (
                        <div className="flex items-start gap-2 mb-2">
                          <Stethoscope className="w-3.5 h-3.5 text-indigo-400 flex-shrink-0 mt-0.5" />
                          <p className="text-xs text-slate-600 line-clamp-2">{prescription.diagnosis}</p>
                        </div>
                      )}

                      {/* Medication */}
                      {prescription.medication && (
                        <div className="flex items-start gap-2 mb-2">
                          <Pill className="w-3.5 h-3.5 text-green-400 flex-shrink-0 mt-0.5" />
                          <p className="text-xs text-slate-600 line-clamp-1">{prescription.medication}</p>
                        </div>
                      )}

                      {/* Infection */}
                      {prescription.infection_assessment && !prescription.infection_assessment.toLowerCase().includes('no infection') && (
                        <div className="flex items-center gap-1.5 mb-2">
                          <Bug className="w-3.5 h-3.5 text-amber-500" />
                          <span className="text-[10px] font-medium text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">
                            {prescription.infection_assessment.length > 30
                              ? prescription.infection_assessment.substring(0, 30) + '...'
                              : prescription.infection_assessment
                            }
                          </span>
                        </div>
                      )}
                    </div>
                  </button>

                  {/* Card Footer - with PDF export */}
                  <div className="px-5 py-3 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <SignatureBadge
                        documentType="prescription"
                        documentId={prescription.id}
                        compact={true}
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      {/* PDF Export Button */}
                      <button
                        onClick={(e) => handleQuickExportPdf(prescription, e)}
                        disabled={isExporting}
                        className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors disabled:opacity-50"
                        title="Export PDF"
                      >
                        {isExporting ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <FileDown className="w-3 h-3" />
                        )}
                        <span className="hidden sm:inline">PDF</span>
                      </button>

                      {prescription.follow_up_date && (
                        <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full flex items-center gap-1 ${
                          isOverdue
                            ? 'bg-red-100 text-red-700'
                            : 'bg-teal-50 text-teal-700'
                        }`}>
                          <CalendarDays className="w-3 h-3" />
                          {new Date(prescription.follow_up_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Table View */
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="text-left px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Client</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Diagnosis</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Medication</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Status</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Signature</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Follow-up</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Date</th>
                    <th className="text-center px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">PDF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredPrescriptions.map((prescription) => {
                    const status = statusConfig[prescription.status] || statusConfig.draft;
                    const isOverdue = prescription.follow_up_date &&
                      new Date(prescription.follow_up_date) < new Date() &&
                      prescription.status !== 'dispensed';
                    const isExporting = exportingPdfId === prescription.id;

                    return (
                      <tr
                        key={prescription.id}
                        onClick={() => openDetail(prescription)}
                        className="hover:bg-blue-50/50 cursor-pointer transition-colors"
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-bold text-xs flex-shrink-0">
                              {prescription.clients?.full_name?.charAt(0) || '?'}
                            </div>
                            <div>
                              <p className="text-sm font-medium text-slate-900">{prescription.clients?.full_name || 'Unknown'}</p>
                              <p className="text-xs text-slate-400">{prescription.clients?.phone || ''}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <p className="text-sm text-slate-700 max-w-[200px] truncate">{prescription.diagnosis || '-'}</p>
                        </td>
                        <td className="px-5 py-3.5">
                          <p className="text-sm text-slate-700 max-w-[180px] truncate">{prescription.medication || '-'}</p>
                        </td>
                        <td className="px-5 py-3.5">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${status.bgColor} ${status.color}`}>
                            {status.icon}
                            {status.label}
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <SignatureBadge
                            documentType="prescription"
                            documentId={prescription.id}
                            compact={true}
                          />
                        </td>
                        <td className="px-5 py-3.5">
                          {prescription.follow_up_date ? (
                            <span className={`text-xs font-medium ${isOverdue ? 'text-red-600' : 'text-slate-600'}`}>
                              {new Date(prescription.follow_up_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                              {isOverdue && (
                                <AlertTriangle className="w-3 h-3 inline ml-1 text-red-500" />
                              )}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">-</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="text-xs text-slate-500">
                            {new Date(prescription.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-center">
                          <button
                            onClick={(e) => handleQuickExportPdf(prescription, e)}
                            disabled={isExporting}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors disabled:opacity-50"
                            title="Export PDF"
                          >
                            {isExporting ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <FileDown className="w-3.5 h-3.5" />
                            )}
                            PDF
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Results count */}
        {!loading && filteredPrescriptions.length > 0 && (
          <div className="text-center">
            <p className="text-xs text-slate-400">
              Showing {filteredPrescriptions.length} of {prescriptions.length} prescriptions
            </p>
          </div>
        )}
      </div>
    );
  }
};

export default PrescriptionsView;
