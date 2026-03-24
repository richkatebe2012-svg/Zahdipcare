import React, { useState, useEffect } from 'react';
import { useAppContext } from '@/contexts/AppContext';
import { useLogoContext } from '@/contexts/LogoContext';
import { supabase } from '@/lib/supabase';
import { toast } from '@/components/ui/use-toast';
import { generatePrescriptionPdf } from '@/lib/prescriptionPdf';
import { logPrescriptionAudit } from '@/lib/prescriptionAudit';
import SignDocumentModal from '@/components/signatures/SignDocumentModal';
import SignatureBadge from '@/components/signatures/SignatureBadge';
import AuditTimeline from '@/components/prescriptions/AuditTimeline';
import type { Prescription, User } from '@/types';
import {
  ArrowLeft, Stethoscope, Bug, Pill, ClipboardList, CalendarDays,
  User as UserIcon, PenTool, Edit3, Printer, Clock, ShieldCheck,
  CheckCircle2, AlertTriangle, Package, FileDown, Loader2, History
} from 'lucide-react';

interface PrescriptionDetailProps {
  prescription: Prescription;
  onBack: () => void;
  onUpdated: (prescription: Prescription) => void;
  onEdit: () => void;
}

const PrescriptionDetail: React.FC<PrescriptionDetailProps> = ({
  prescription,
  onBack,
  onUpdated,
  onEdit,
}) => {
  const { currentUser } = useAppContext();
  const { logoUrl } = useLogoContext();
  const [showSignModal, setShowSignModal] = useState(false);
  const [prescriber, setPrescriber] = useState<User | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [auditRefreshTrigger, setAuditRefreshTrigger] = useState(0);

  useEffect(() => {
    loadPrescriber();
  }, [prescription.prescribed_by]);

  // Log "viewed" audit event on mount
  useEffect(() => {
    if (currentUser) {
      logPrescriptionAudit({
        action: 'viewed',
        prescriptionId: prescription.id,
        userId: currentUser.id,
        userName: currentUser.full_name,
        userRole: currentUser.role,
        metadata: {
          client_name: prescription.clients?.full_name || 'Unknown',
          status: prescription.status,
        },
      }).then(() => {
        setAuditRefreshTrigger(prev => prev + 1);
      });
    }
  }, [prescription.id]);

  const loadPrescriber = async () => {
    if (!prescription.prescribed_by) return;
    const { data } = await supabase
      .from('users')
      .select('*')
      .eq('id', prescription.prescribed_by)
      .single();
    if (data) setPrescriber(data as User);
  };

  const canSign = currentUser && (
    currentUser.role === 'super_admin' ||
    currentUser.role === 'audiology_technician' ||
    currentUser.role === 'hear_care_assistant' ||
    currentUser.id === prescription.prescribed_by
  );

  const canEdit = prescription.status === 'draft' && (
    currentUser?.id === prescription.prescribed_by ||
    currentUser?.role === 'super_admin'
  );

  const handleSigned = async () => {
    // Update prescription status to signed
    const { data, error } = await supabase
      .from('prescriptions')
      .update({
        status: 'signed',
        signed_at: new Date().toISOString(),
      })
      .eq('id', prescription.id)
      .select('*, clients(*)')
      .single();

    if (!error && data) {
      onUpdated(data as Prescription);

      // Log signed audit event
      if (currentUser) {
        await logPrescriptionAudit({
          action: 'signed',
          prescriptionId: prescription.id,
          userId: currentUser.id,
          userName: currentUser.full_name,
          userRole: currentUser.role,
          metadata: {
            client_name: data.clients?.full_name || 'Unknown',
            previous_status: prescription.status,
            new_status: 'signed',
          },
          notes: `Prescription digitally signed by ${currentUser.full_name}`,
        });
        setAuditRefreshTrigger(prev => prev + 1);
      }
    }
    setRefreshKey(prev => prev + 1);
  };

  const handleDispense = async () => {
    const { data, error } = await supabase
      .from('prescriptions')
      .update({ status: 'dispensed' })
      .eq('id', prescription.id)
      .select('*, clients(*)')
      .single();

    if (error) {
      toast({ title: 'Error', description: 'Failed to update status.', variant: 'destructive' });
    } else if (data) {
      toast({ title: 'Dispensed', description: 'Prescription marked as dispensed.' });
      onUpdated(data as Prescription);

      // Log dispensed audit event
      if (currentUser) {
        await logPrescriptionAudit({
          action: 'dispensed',
          prescriptionId: prescription.id,
          userId: currentUser.id,
          userName: currentUser.full_name,
          userRole: currentUser.role,
          metadata: {
            client_name: data.clients?.full_name || 'Unknown',
            previous_status: prescription.status,
            new_status: 'dispensed',
            medication: prescription.medication || 'N/A',
          },
          notes: `Prescription dispensed by ${currentUser.full_name}`,
        });
        setAuditRefreshTrigger(prev => prev + 1);
      }
    }
  };

  const handlePrint = () => {
    window.print();

    // Log print audit event
    if (currentUser) {
      logPrescriptionAudit({
        action: 'printed',
        prescriptionId: prescription.id,
        userId: currentUser.id,
        userName: currentUser.full_name,
        userRole: currentUser.role,
        metadata: {
          client_name: prescription.clients?.full_name || 'Unknown',
          status: prescription.status,
        },
      }).then(() => {
        setAuditRefreshTrigger(prev => prev + 1);
      });
    }
  };

  const handleExportPdf = async () => {
    setExportingPdf(true);
    try {
      await generatePrescriptionPdf({
        prescription,
        prescriber,
        logoUrl,
      });
      toast({
        title: 'PDF Exported',
        description: `Prescription PDF for ${prescription.clients?.full_name || 'client'} has been downloaded.`,
      });

      // Log PDF export audit event
      if (currentUser) {
        await logPrescriptionAudit({
          action: 'pdf_exported',
          prescriptionId: prescription.id,
          userId: currentUser.id,
          userName: currentUser.full_name,
          userRole: currentUser.role,
          metadata: {
            client_name: prescription.clients?.full_name || 'Unknown',
            status: prescription.status,
            is_signed: prescription.status === 'signed' || prescription.status === 'dispensed',
          },
          notes: `PDF exported for ${prescription.clients?.full_name || 'client'}`,
        });
        setAuditRefreshTrigger(prev => prev + 1);
      }
    } catch (err: any) {
      console.error('PDF export error:', err);
      toast({
        title: 'Export Failed',
        description: 'Could not generate the PDF. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setExportingPdf(false);
    }
  };

  const statusConfig = {
    draft: { label: 'Draft', color: 'bg-amber-100 text-amber-700 border-amber-200', icon: <Edit3 className="w-3.5 h-3.5" /> },
    signed: { label: 'Signed', color: 'bg-emerald-100 text-emerald-700 border-emerald-200', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
    dispensed: { label: 'Dispensed', color: 'bg-blue-100 text-blue-700 border-blue-200', icon: <Package className="w-3.5 h-3.5" /> },
  };

  const status = statusConfig[prescription.status] || statusConfig.draft;

  return (
    <>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="flex items-center gap-2 text-slate-500 hover:text-slate-700 font-medium text-sm transition-colors px-3 py-2 rounded-xl hover:bg-slate-100"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
            <div className="h-6 w-px bg-slate-200" />
            <h2 className="text-xl font-bold text-slate-900">Prescription Details</h2>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <SignatureBadge
              key={refreshKey}
              documentType="prescription"
              documentId={prescription.id}
              showDetails={true}
            />
            <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border ${status.color}`}>
              {status.icon}
              {status.label}
            </span>
          </div>
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Prescription Details */}
          <div className="lg:col-span-2 space-y-5">
            {/* Patient Info Card */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="bg-gradient-to-r from-blue-50 to-indigo-50 px-6 py-4 border-b border-blue-100">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-blue-600 flex items-center justify-center text-white font-bold text-lg">
                    {prescription.clients?.full_name?.charAt(0) || '?'}
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">{prescription.clients?.full_name || 'Unknown Client'}</h3>
                    <p className="text-sm text-slate-500">
                      {prescription.clients?.phone || prescription.clients?.email || 'No contact info'}
                      {prescription.clients?.gender ? ` · ${prescription.clients.gender}` : ''}
                      {prescription.clients?.date_of_birth ? ` · DOB: ${new Date(prescription.clients.date_of_birth).toLocaleDateString()}` : ''}
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-6 space-y-6">
                {/* Diagnosis */}
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Stethoscope className="w-4 h-4 text-indigo-500" />
                    <h4 className="text-sm font-semibold text-slate-700">Diagnosis</h4>
                  </div>
                  <div className="bg-indigo-50/50 rounded-xl p-4 border border-indigo-100">
                    <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
                      {prescription.diagnosis || 'No diagnosis recorded'}
                    </p>
                  </div>
                </div>

                {/* Infection Assessment */}
                {prescription.infection_assessment && (
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <Bug className="w-4 h-4 text-amber-500" />
                      <h4 className="text-sm font-semibold text-slate-700">Infection Assessment</h4>
                    </div>
                    <div className={`rounded-xl p-4 border ${
                      prescription.infection_assessment.toLowerCase().includes('no infection')
                        ? 'bg-green-50/50 border-green-100'
                        : 'bg-amber-50/50 border-amber-100'
                    }`}>
                      <div className="flex items-start gap-2">
                        {!prescription.infection_assessment.toLowerCase().includes('no infection') && (
                          <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
                        )}
                        <p className="text-sm text-slate-800 leading-relaxed">
                          {prescription.infection_assessment}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Medication */}
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Pill className="w-4 h-4 text-green-500" />
                    <h4 className="text-sm font-semibold text-slate-700">Medication</h4>
                  </div>
                  <div className="bg-green-50/50 rounded-xl p-4 border border-green-100">
                    <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
                      {prescription.medication || 'No medication prescribed'}
                    </p>
                  </div>
                </div>

                {/* Instructions */}
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <ClipboardList className="w-4 h-4 text-purple-500" />
                    <h4 className="text-sm font-semibold text-slate-700">Patient Instructions</h4>
                  </div>
                  <div className="bg-purple-50/50 rounded-xl p-4 border border-purple-100">
                    <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
                      {prescription.instructions || 'No instructions provided'}
                    </p>
                  </div>
                </div>

                {/* Follow-up Date */}
                {prescription.follow_up_date && (
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <CalendarDays className="w-4 h-4 text-teal-500" />
                      <h4 className="text-sm font-semibold text-slate-700">Follow-up Date</h4>
                    </div>
                    <div className="bg-teal-50/50 rounded-xl p-4 border border-teal-100">
                      <p className="text-sm font-medium text-teal-800">
                        {new Date(prescription.follow_up_date).toLocaleDateString('en-US', {
                          weekday: 'long',
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                        })}
                      </p>
                      {new Date(prescription.follow_up_date) > new Date() && (
                        <p className="text-xs text-teal-600 mt-1">
                          In {Math.ceil((new Date(prescription.follow_up_date).getTime() - Date.now()) / 86400000)} days
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Activity Log / Audit Timeline */}
            <AuditTimeline
              prescriptionId={prescription.id}
              refreshTrigger={auditRefreshTrigger}
            />
          </div>

          {/* Right Column - Actions & Meta */}
          <div className="space-y-5">
            {/* Actions Card */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
              <h4 className="text-sm font-bold text-slate-700 mb-4">Actions</h4>
              <div className="space-y-2.5">
                {/* Sign Button */}
                {canSign && prescription.status === 'draft' && (
                  <button
                    onClick={() => setShowSignModal(true)}
                    className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-medium text-sm transition-all shadow-lg shadow-indigo-200"
                  >
                    <PenTool className="w-4 h-4" />
                    Sign Prescription
                  </button>
                )}

                {/* Dispense Button */}
                {prescription.status === 'signed' && (
                  currentUser?.role === 'super_admin' ||
                  currentUser?.role === 'hear_care_assistant' ||
                  currentUser?.role === 'audiology_technician'
                ) && (
                  <button
                    onClick={handleDispense}
                    className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white font-medium text-sm transition-all shadow-lg shadow-blue-200"
                  >
                    <Package className="w-4 h-4" />
                    Mark as Dispensed
                  </button>
                )}

                {/* Export PDF Button */}
                <button
                  onClick={handleExportPdf}
                  disabled={exportingPdf}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-medium text-sm transition-all shadow-lg shadow-emerald-200 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {exportingPdf ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Generating PDF...
                    </>
                  ) : (
                    <>
                      <FileDown className="w-4 h-4" />
                      Export PDF
                    </>
                  )}
                </button>

                {/* PDF info note for signed prescriptions */}
                {(prescription.status === 'signed' || prescription.status === 'dispensed') && (
                  <div className="flex items-start gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-medium text-emerald-800">Verified PDF</p>
                      <p className="text-[10px] text-emerald-600 mt-0.5">
                        The exported PDF includes the digital signature and verification hash watermark for authenticity.
                      </p>
                    </div>
                  </div>
                )}

                {/* Draft PDF warning */}
                {prescription.status === 'draft' && (
                  <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200">
                    <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-medium text-amber-800">Draft Document</p>
                      <p className="text-[10px] text-amber-600 mt-0.5">
                        This prescription is unsigned. The PDF will include a DRAFT watermark. Sign before exporting for a verified document.
                      </p>
                    </div>
                  </div>
                )}

                {/* Edit Button */}
                {canEdit && (
                  <button
                    onClick={onEdit}
                    className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium text-sm transition-colors"
                  >
                    <Edit3 className="w-4 h-4" />
                    Edit Prescription
                  </button>
                )}

                {/* Print Button */}
                <button
                  onClick={handlePrint}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium text-sm transition-colors"
                >
                  <Printer className="w-4 h-4" />
                  Print
                </button>
              </div>
            </div>

            {/* Prescriber Info */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
              <h4 className="text-sm font-bold text-slate-700 mb-3">Prescriber</h4>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-teal-500 to-emerald-600 flex items-center justify-center text-white font-bold text-sm">
                  {prescriber?.full_name?.charAt(0) || '?'}
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">{prescriber?.full_name || 'Unknown'}</p>
                  <p className="text-xs text-slate-500 capitalize">
                    {prescriber?.title || prescriber?.role?.replace(/_/g, ' ') || 'Staff'}
                  </p>
                </div>
              </div>
            </div>

            {/* Metadata */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
              <h4 className="text-sm font-bold text-slate-700 mb-3">Details</h4>
              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" /> Created
                  </span>
                  <span className="font-medium text-slate-900">
                    {new Date(prescription.created_at).toLocaleDateString('en-US', {
                      month: 'short', day: 'numeric', year: 'numeric',
                    })}
                  </span>
                </div>
                {prescription.signed_at && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5" /> Signed
                    </span>
                    <span className="font-medium text-emerald-700">
                      {new Date(prescription.signed_at).toLocaleDateString('en-US', {
                        month: 'short', day: 'numeric', year: 'numeric',
                      })}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Status</span>
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${status.color}`}>
                    {status.icon} {status.label}
                  </span>
                </div>
              </div>
            </div>

            {/* Signature Verification */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
              <h4 className="text-sm font-bold text-slate-700 mb-3">Signature Verification</h4>
              <SignatureBadge
                key={`detail-${refreshKey}`}
                documentType="prescription"
                documentId={prescription.id}
                showDetails={true}
              />
            </div>

            {/* Audit Summary Card */}
            <div className="bg-gradient-to-br from-violet-50 to-purple-50 rounded-2xl border border-violet-200 p-5">
              <div className="flex items-center gap-2 mb-2">
                <History className="w-4 h-4 text-violet-600" />
                <h4 className="text-sm font-bold text-violet-900">Audit Trail</h4>
              </div>
              <p className="text-xs text-violet-600 leading-relaxed">
                All actions on this prescription are tracked with timestamps, user info, and IP addresses for compliance and accountability.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Sign Document Modal */}
      {showSignModal && (
        <SignDocumentModal
          isOpen={showSignModal}
          onClose={() => setShowSignModal(false)}
          onSigned={handleSigned}
          documentType="prescription"
          documentId={prescription.id}
          documentTitle={`Prescription for ${prescription.clients?.full_name || 'Client'}`}
          documentDescription={`Diagnosis: ${prescription.diagnosis || 'N/A'} | Medication: ${prescription.medication || 'N/A'}`}
        />
      )}
    </>
  );
};

export default PrescriptionDetail;
