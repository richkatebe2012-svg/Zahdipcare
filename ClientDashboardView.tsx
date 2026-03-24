import React, { useEffect, useState } from 'react';
import { useAppContext } from '@/contexts/AppContext';
import { useLogoContext } from '@/contexts/LogoContext';
import { supabase } from '@/lib/supabase';
import { generatePrescriptionPdf } from '@/lib/prescriptionPdf';
import { logPrescriptionAudit } from '@/lib/prescriptionAudit';
import SignatureBadge from '@/components/signatures/SignatureBadge';
import { toast } from '@/components/ui/use-toast';
import type { Client, Appointment, Audiogram, Prescription, User } from '@/types';
import { MILESTONE_STAGES, MILESTONE_LABELS } from '@/types';
import {
  Ear, Calendar, Activity, CheckCircle2, Clock, ArrowRight,
  User as UserIcon, Phone, Mail, MapPin, Shield, ChevronRight, Volume2,
  FileText, Bell, Stethoscope, Pill, ShieldCheck, CalendarDays,
  Package, Edit3, Bug, FileDown, Loader2
} from 'lucide-react';

const ClientDashboardView: React.FC = () => {
  const { currentUser, setActiveView, notifications } = useAppContext();
  const { logoUrl } = useLogoContext();
  const [clientRecord, setClientRecord] = useState<Client | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [audiograms, setAudiograms] = useState<Audiogram[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedPrescription, setExpandedPrescription] = useState<string | null>(null);
  const [exportingPdfId, setExportingPdfId] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, [currentUser]);

  const loadData = async () => {
    if (!currentUser) return;
    setLoading(true);

    // Find client record matching user email
    const { data: clientData } = await supabase
      .from('clients')
      .select('*')
      .eq('email', currentUser.email)
      .single();

    if (clientData) {
      setClientRecord(clientData);

      // Load appointments, audiograms, and prescriptions in parallel
      const [apptRes, audioRes, presRes] = await Promise.all([
        supabase
          .from('appointments')
          .select('*, users(*)')
          .eq('client_id', clientData.id)
          .order('date', { ascending: true }),
        supabase
          .from('audiograms')
          .select('*')
          .eq('client_id', clientData.id)
          .order('created_at', { ascending: false }),
        supabase
          .from('prescriptions')
          .select('*')
          .eq('client_id', clientData.id)
          .order('created_at', { ascending: false }),
      ]);

      if (apptRes.data) setAppointments(apptRes.data);
      if (audioRes.data) setAudiograms(audioRes.data);
      if (presRes.data) setPrescriptions(presRes.data as Prescription[]);
    }

    setLoading(false);
  };

  const handleExportPrescriptionPdf = async (prescription: Prescription, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent expanding the prescription card
    setExportingPdfId(prescription.id);
    try {
      // Fetch prescriber info
      let prescriber: User | null = null;
      if (prescription.prescribed_by) {
        const { data } = await supabase
          .from('users')
          .select('*')
          .eq('id', prescription.prescribed_by)
          .single();
        if (data) prescriber = data as User;
      }

      // Ensure client data is attached
      const prescriptionWithClient: Prescription = {
        ...prescription,
        clients: prescription.clients || clientRecord || undefined,
      };

      await generatePrescriptionPdf({
        prescription: prescriptionWithClient,
        prescriber,
        logoUrl,
      });

      toast({
        title: 'PDF Downloaded',
        description: `Prescription PDF has been saved to your downloads.`,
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
            client_name: clientRecord?.full_name || 'Unknown',
            status: prescription.status,
            export_source: 'client_dashboard',
          },
          notes: `PDF exported from client dashboard by ${currentUser.full_name}`,
        });
      }
    } catch (err) {
      console.error('PDF export error:', err);
      toast({
        title: 'Export Failed',
        description: 'Could not generate the PDF. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setExportingPdfId(null);
    }
  };


  const upcomingAppointments = appointments.filter(a => a.status === 'scheduled' && new Date(a.date) >= new Date());
  const unreadNotifs = notifications.filter(n => !n.is_read).length;
  const signedPrescriptions = prescriptions.filter(p => p.status === 'signed' || p.status === 'dispensed');

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-teal-200 border-t-teal-600 rounded-full animate-spin mx-auto" />
          <p className="mt-4 text-slate-500">Loading your dashboard...</p>
        </div>
      </div>
    );
  }

  const currentMilestoneIdx = clientRecord ? MILESTONE_STAGES.indexOf(clientRecord.milestone) : 0;

  const statusConfig: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
    draft: { label: 'Draft', color: 'bg-amber-100 text-amber-700', icon: <Edit3 className="w-3 h-3" /> },
    signed: { label: 'Signed', color: 'bg-emerald-100 text-emerald-700', icon: <ShieldCheck className="w-3 h-3" /> },
    dispensed: { label: 'Dispensed', color: 'bg-blue-100 text-blue-700', icon: <Package className="w-3 h-3" /> },
  };

  return (
    <div className="space-y-6">
      {/* Welcome Header */}
      <div className="bg-gradient-to-r from-teal-600 via-teal-700 to-cyan-700 rounded-2xl p-6 lg:p-8 text-white relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/2" />
        <div className="absolute bottom-0 left-1/3 w-48 h-48 bg-white/5 rounded-full translate-y-1/2" />
        <div className="relative z-10">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <UserIcon className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="text-2xl lg:text-3xl font-bold">
                Welcome, {currentUser?.full_name?.split(' ')[0]}!
              </h1>
              <p className="text-teal-100 mt-1">Your hearing health journey</p>
              <p className="text-teal-200 text-sm mt-0.5">
                {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="w-11 h-11 rounded-xl bg-teal-50 flex items-center justify-center mb-3">
            <Activity className="w-6 h-6 text-teal-600" />
          </div>
          <p className="text-lg font-bold text-slate-900">{MILESTONE_LABELS[clientRecord?.milestone || 'registration']}</p>
          <p className="text-sm text-slate-500">Current Stage</p>
        </div>
        <button onClick={() => setActiveView('my-appointments')} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm text-left hover:shadow-md transition-all">
          <div className="w-11 h-11 rounded-xl bg-blue-50 flex items-center justify-center mb-3">
            <Calendar className="w-6 h-6 text-blue-600" />
          </div>
          <p className="text-lg font-bold text-slate-900">{upcomingAppointments.length}</p>
          <p className="text-sm text-slate-500">Upcoming Visits</p>
        </button>
        <button onClick={() => setActiveView('self-test')} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm text-left hover:shadow-md transition-all">
          <div className="w-11 h-11 rounded-xl bg-purple-50 flex items-center justify-center mb-3">
            <Volume2 className="w-6 h-6 text-purple-600" />
          </div>
          <p className="text-lg font-bold text-slate-900">{audiograms.length}</p>
          <p className="text-sm text-slate-500">Hearing Tests</p>
        </button>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="w-11 h-11 rounded-xl bg-indigo-50 flex items-center justify-center mb-3">
            <Stethoscope className="w-6 h-6 text-indigo-600" />
          </div>
          <p className="text-lg font-bold text-slate-900">{prescriptions.length}</p>
          <p className="text-sm text-slate-500">Prescriptions</p>
        </div>
        <button onClick={() => setActiveView('notifications')} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm text-left hover:shadow-md transition-all">
          <div className="w-11 h-11 rounded-xl bg-amber-50 flex items-center justify-center mb-3">
            <Bell className="w-6 h-6 text-amber-600" />
          </div>
          <p className="text-lg font-bold text-slate-900">{unreadNotifs}</p>
          <p className="text-sm text-slate-500">Notifications</p>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Milestone Tracker */}
        <div className="lg:col-span-2 space-y-6">
          {/* Care Journey */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
              <Activity className="w-5 h-5 text-teal-600" />
              Your Care Journey
            </h3>
            <div className="space-y-3">
              {MILESTONE_STAGES.map((stage, i) => {
                const isCompleted = i < currentMilestoneIdx;
                const isCurrent = i === currentMilestoneIdx;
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
                      isCurrent ? 'bg-teal-600 text-white ring-4 ring-teal-100' :
                      'bg-slate-200 text-slate-500'
                    }`}>
                      {isCompleted ? <CheckCircle2 className="w-5 h-5" /> : i + 1}
                    </div>
                    <div className="flex-1">
                      <p className={`text-sm font-semibold ${
                        isCurrent ? 'text-teal-800' : isCompleted ? 'text-green-700' : 'text-slate-400'
                      }`}>
                        {MILESTONE_LABELS[stage]}
                      </p>
                      <p className="text-xs text-slate-400">
                        {isCompleted ? 'Completed' : isCurrent ? 'You are here' : 'Upcoming'}
                      </p>
                    </div>
                    {isCurrent && (
                      <span className="text-xs font-medium bg-teal-100 text-teal-700 px-3 py-1 rounded-full">Current</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Signed Prescriptions Section */}
          {prescriptions.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Stethoscope className="w-5 h-5 text-indigo-600" />
                  My Prescriptions
                </h3>
                <button
                  onClick={() => setActiveView('my-records')}
                  className="text-sm text-teal-600 hover:text-teal-700 font-medium flex items-center gap-1"
                >
                  View All <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3">
                {prescriptions.slice(0, 5).map((prescription) => {
                  const status = statusConfig[prescription.status] || statusConfig.draft;
                  const isExpanded = expandedPrescription === prescription.id;
                  const isSigned = prescription.status === 'signed' || prescription.status === 'dispensed';
                  const isExporting = exportingPdfId === prescription.id;

                  return (
                    <div
                      key={prescription.id}
                      className={`rounded-xl border transition-all ${
                        isSigned
                          ? 'border-emerald-200 bg-emerald-50/30'
                          : 'border-slate-200 bg-slate-50/50'
                      }`}
                    >
                      <button
                        onClick={() => setExpandedPrescription(isExpanded ? null : prescription.id)}
                        className="w-full p-4 text-left"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 flex-1 min-w-0">
                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                              isSigned
                                ? 'bg-emerald-100'
                                : 'bg-slate-100'
                            }`}>
                              <Stethoscope className={`w-5 h-5 ${
                                isSigned
                                  ? 'text-emerald-600'
                                  : 'text-slate-400'
                              }`} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold text-slate-900 truncate">
                                {prescription.diagnosis || 'Prescription'}
                              </p>
                              <div className="flex items-center gap-2 mt-1 flex-wrap">
                                <span className="text-xs text-slate-500">
                                  {new Date(prescription.created_at).toLocaleDateString('en-US', {
                                    month: 'short', day: 'numeric', year: 'numeric',
                                  })}
                                </span>
                                {prescription.medication && (
                                  <span className="text-xs text-slate-400 flex items-center gap-1">
                                    <Pill className="w-3 h-3" />
                                    {prescription.medication.length > 40
                                      ? prescription.medication.substring(0, 40) + '...'
                                      : prescription.medication
                                    }
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <SignatureBadge
                              documentType="prescription"
                              documentId={prescription.id}
                              compact={true}
                            />
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${status.color}`}>
                              {status.icon}
                              {status.label}
                            </span>
                          </div>
                        </div>
                      </button>

                      {/* Expanded Details */}
                      {isExpanded && (
                        <div className="px-4 pb-4 pt-0 border-t border-slate-100 mt-0">
                          <div className="pt-3 space-y-3">
                            {/* Diagnosis */}
                            {prescription.diagnosis && (
                              <div className="flex items-start gap-2">
                                <Stethoscope className="w-3.5 h-3.5 text-indigo-400 flex-shrink-0 mt-0.5" />
                                <div>
                                  <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Diagnosis</p>
                                  <p className="text-sm text-slate-800">{prescription.diagnosis}</p>
                                </div>
                              </div>
                            )}

                            {/* Infection Assessment */}
                            {prescription.infection_assessment && (
                              <div className="flex items-start gap-2">
                                <Bug className="w-3.5 h-3.5 text-amber-400 flex-shrink-0 mt-0.5" />
                                <div>
                                  <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Infection Assessment</p>
                                  <p className="text-sm text-slate-800">{prescription.infection_assessment}</p>
                                </div>
                              </div>
                            )}

                            {/* Medication */}
                            {prescription.medication && (
                              <div className="flex items-start gap-2">
                                <Pill className="w-3.5 h-3.5 text-green-400 flex-shrink-0 mt-0.5" />
                                <div>
                                  <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Medication</p>
                                  <p className="text-sm text-slate-800">{prescription.medication}</p>
                                </div>
                              </div>
                            )}

                            {/* Instructions */}
                            {prescription.instructions && (
                              <div className="flex items-start gap-2">
                                <FileText className="w-3.5 h-3.5 text-purple-400 flex-shrink-0 mt-0.5" />
                                <div>
                                  <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Instructions</p>
                                  <p className="text-sm text-slate-800">{prescription.instructions}</p>
                                </div>
                              </div>
                            )}

                            {/* Follow-up Date */}
                            {prescription.follow_up_date && (
                              <div className="flex items-start gap-2">
                                <CalendarDays className="w-3.5 h-3.5 text-teal-400 flex-shrink-0 mt-0.5" />
                                <div>
                                  <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Follow-up Date</p>
                                  <p className="text-sm text-teal-700 font-medium">
                                    {new Date(prescription.follow_up_date).toLocaleDateString('en-US', {
                                      weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
                                    })}
                                  </p>
                                </div>
                              </div>
                            )}

                            {/* Signature Verification */}
                            <div className="pt-2 border-t border-slate-100">
                              <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-2">Signature Verification</p>
                              <SignatureBadge
                                documentType="prescription"
                                documentId={prescription.id}
                                showDetails={true}
                              />
                            </div>

                            {/* PDF Export Button */}
                            {isSigned && (
                              <div className="pt-2 border-t border-slate-100">
                                <button
                                  onClick={(e) => handleExportPrescriptionPdf(prescription, e)}
                                  disabled={isExporting}
                                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-medium text-sm transition-all shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                  {isExporting ? (
                                    <>
                                      <Loader2 className="w-4 h-4 animate-spin" />
                                      Generating PDF...
                                    </>
                                  ) : (
                                    <>
                                      <FileDown className="w-4 h-4" />
                                      Download Signed PDF
                                    </>
                                  )}
                                </button>
                                <p className="text-[10px] text-emerald-600 text-center mt-1.5">
                                  Includes digital signature & verification hash
                                </p>
                              </div>
                            )}

                            {/* Draft export option */}
                            {!isSigned && (
                              <div className="pt-2 border-t border-slate-100">
                                <button
                                  onClick={(e) => handleExportPrescriptionPdf(prescription, e)}
                                  disabled={isExporting}
                                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                  {isExporting ? (
                                    <>
                                      <Loader2 className="w-4 h-4 animate-spin" />
                                      Generating...
                                    </>
                                  ) : (
                                    <>
                                      <FileDown className="w-4 h-4" />
                                      Download Draft PDF
                                    </>
                                  )}
                                </button>
                                <p className="text-[10px] text-amber-600 text-center mt-1.5">
                                  Draft - awaiting signature
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Summary badges */}
              {signedPrescriptions.length > 0 && (
                <div className="mt-4 pt-4 border-t border-slate-100 flex items-center gap-3 flex-wrap">
                  <div className="flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-full border border-emerald-200">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span className="font-medium">{signedPrescriptions.length} verified prescription{signedPrescriptions.length !== 1 ? 's' : ''}</span>
                  </div>
                  {prescriptions.filter(p => p.status === 'draft').length > 0 && (
                    <div className="flex items-center gap-1.5 text-xs text-amber-700 bg-amber-50 px-3 py-1.5 rounded-full border border-amber-200">
                      <Edit3 className="w-3.5 h-3.5" />
                      <span className="font-medium">{prescriptions.filter(p => p.status === 'draft').length} pending signature</span>
                    </div>
                  )}
                  <div className="flex items-center gap-1.5 text-xs text-teal-700 bg-teal-50 px-3 py-1.5 rounded-full border border-teal-200">
                    <FileDown className="w-3.5 h-3.5" />
                    <span className="font-medium">PDF export available</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Profile & Quick Actions */}
        <div className="space-y-4">
          {/* Profile Card */}
          {clientRecord && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <h3 className="text-lg font-bold text-slate-900 mb-4">My Profile</h3>
              <div className="space-y-3 text-sm">
                <div className="flex items-center gap-3 text-slate-600">
                  <UserIcon className="w-4 h-4 text-slate-400" />
                  <span>{clientRecord.full_name}</span>
                </div>
                {clientRecord.phone && (
                  <div className="flex items-center gap-3 text-slate-600">
                    <Phone className="w-4 h-4 text-slate-400" />
                    <span>{clientRecord.phone}</span>
                  </div>
                )}
                {clientRecord.email && (
                  <div className="flex items-center gap-3 text-slate-600">
                    <Mail className="w-4 h-4 text-slate-400" />
                    <span>{clientRecord.email}</span>
                  </div>
                )}
                {clientRecord.address && (
                  <div className="flex items-center gap-3 text-slate-600">
                    <MapPin className="w-4 h-4 text-slate-400" />
                    <span>{clientRecord.address}</span>
                  </div>
                )}
                {clientRecord.is_vulnerable && (
                  <div className="flex items-center gap-2 mt-2 bg-amber-50 rounded-lg p-2 border border-amber-200">
                    <Shield className="w-4 h-4 text-amber-600" />
                    <span className="text-xs font-medium text-amber-700">Fee Exempt - Vulnerability Assessed</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Quick Actions */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-lg font-bold text-slate-900 mb-4">Quick Actions</h3>
            <div className="space-y-2">
              {[
                { label: 'Take Hearing Test', icon: <Volume2 className="w-5 h-5" />, view: 'self-test' as const, color: 'bg-purple-50 text-purple-700 hover:bg-purple-100' },
                { label: 'My Appointments', icon: <Calendar className="w-5 h-5" />, view: 'my-appointments' as const, color: 'bg-blue-50 text-blue-700 hover:bg-blue-100' },
                { label: 'My Records', icon: <FileText className="w-5 h-5" />, view: 'my-records' as const, color: 'bg-teal-50 text-teal-700 hover:bg-teal-100' },
                { label: 'Sign Language', icon: <Ear className="w-5 h-5" />, view: 'sign-language' as const, color: 'bg-pink-50 text-pink-700 hover:bg-pink-100' },
                { label: 'Notifications', icon: <Bell className="w-5 h-5" />, view: 'notifications' as const, color: 'bg-amber-50 text-amber-700 hover:bg-amber-100' },
              ].map((action) => (
                <button
                  key={action.label}
                  onClick={() => setActiveView(action.view)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl ${action.color} transition-colors text-left`}
                >
                  {action.icon}
                  <span className="text-sm font-medium flex-1">{action.label}</span>
                  <ChevronRight className="w-4 h-4 opacity-50" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Upcoming Appointments */}
      {upcomingAppointments.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-blue-600" />
              Upcoming Appointments
            </h3>
            <button onClick={() => setActiveView('my-appointments')} className="text-sm text-teal-600 hover:text-teal-700 font-medium">
              View All
            </button>
          </div>
          <div className="space-y-3">
            {upcomingAppointments.slice(0, 3).map((appt) => (
              <div key={appt.id} className="flex items-center gap-4 p-4 rounded-xl bg-blue-50/50 border border-blue-100">
                <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center">
                  <Calendar className="w-6 h-6 text-blue-600" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-slate-900">{appt.type || 'Consultation'}</p>
                  <p className="text-xs text-slate-500">
                    {new Date(appt.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} at {appt.time}
                  </p>
                  {appt.users && <p className="text-xs text-slate-400 mt-0.5">With: {appt.users.full_name}</p>}
                </div>
                <div className="flex items-center gap-1 text-blue-600">
                  <Clock className="w-4 h-4" />
                  <span className="text-xs font-medium">
                    {Math.ceil((new Date(appt.date).getTime() - Date.now()) / 86400000)}d
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default ClientDashboardView;
