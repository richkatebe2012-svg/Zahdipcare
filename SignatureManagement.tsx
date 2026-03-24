import React, { useState, useEffect } from 'react';
import { useAppContext } from '@/contexts/AppContext';
import { supabase } from '@/lib/supabase';
import { toast } from '@/components/ui/use-toast';
import SignatureCanvas from './SignatureCanvas';
import type { DigitalSignature, DocumentSignature } from '@/types';
import {
  PenTool, ShieldCheck, Trash2, Plus, Clock, FileText, Save,
  AlertTriangle, CheckCircle2, Loader2, RefreshCw, History, Eye, X, Hand, Fingerprint
} from 'lucide-react';

const SignatureManagement: React.FC = () => {
  const { currentUser } = useAppContext();
  const [signatures, setSignatures] = useState<DigitalSignature[]>([]);
  const [documentSigs, setDocumentSigs] = useState<DocumentSignature[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [newSignatureData, setNewSignatureData] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [previewSig, setPreviewSig] = useState<DigitalSignature | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  useEffect(() => {
    setIsTouchDevice(
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      (window.matchMedia && window.matchMedia('(pointer: coarse)').matches)
    );
  }, []);

  useEffect(() => {
    if (currentUser) loadData();
  }, [currentUser]);

  const loadData = async () => {
    if (!currentUser) return;
    setLoading(true);
    const [sigRes, docRes] = await Promise.all([
      supabase
        .from('digital_signatures')
        .select('*')
        .eq('user_id', currentUser.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('document_signatures')
        .select('*')
        .eq('signer_id', currentUser.id)
        .order('signed_at', { ascending: false })
        .limit(20),
    ]);
    if (sigRes.data) setSignatures(sigRes.data as DigitalSignature[]);
    if (docRes.data) setDocumentSigs(docRes.data as DocumentSignature[]);
    setLoading(false);
  };

  const handleSaveSignature = async () => {
    if (!currentUser || !newSignatureData) return;
    setSaving(true);
    try {
      await supabase
        .from('digital_signatures')
        .update({ is_active: false })
        .eq('user_id', currentUser.id);

      const { error } = await supabase.from('digital_signatures').insert({
        user_id: currentUser.id,
        signature_data: newSignatureData,
        signature_type: 'drawn',
        is_active: true,
      });

      if (error) throw error;

      toast({ title: 'Signature Saved', description: 'Your digital signature has been saved and activated.' });
      setShowCreate(false);
      setNewSignatureData(null);
      loadData();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message || 'Failed to save signature.', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const handleSetActive = async (sigId: string) => {
    if (!currentUser) return;
    await supabase
      .from('digital_signatures')
      .update({ is_active: false })
      .eq('user_id', currentUser.id);
    await supabase
      .from('digital_signatures')
      .update({ is_active: true })
      .eq('id', sigId);
    toast({ title: 'Signature Activated' });
    loadData();
  };

  const handleDelete = async (sigId: string) => {
    await supabase.from('digital_signatures').delete().eq('id', sigId);
    toast({ title: 'Signature Deleted' });
    setDeleteConfirm(null);
    loadData();
  };

  const activeSignature = signatures.find(s => s.is_active);
  const inactiveSignatures = signatures.filter(s => !s.is_active);

  const documentTypeLabels: Record<string, string> = {
    prescription: 'Prescription',
    payroll: 'Payroll',
    board_minutes: 'Board Minutes',
    report: 'Report',
    cashbook: 'Cashbook',
    other: 'Document',
  };

  const documentTypeColors: Record<string, string> = {
    prescription: 'bg-blue-100 text-blue-700',
    payroll: 'bg-purple-100 text-purple-700',
    board_minutes: 'bg-amber-100 text-amber-700',
    report: 'bg-teal-100 text-teal-700',
    cashbook: 'bg-green-100 text-green-700',
    other: 'bg-slate-100 text-slate-700',
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-48">
        <div className="text-center">
          <Loader2 className="w-8 h-8 text-teal-600 animate-spin mx-auto mb-2" />
          <p className="text-sm text-slate-500">Loading signature data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Touch Device Info Banner */}
      {isTouchDevice && (
        <div className="bg-gradient-to-r from-teal-50 to-emerald-50 rounded-2xl border border-teal-200 p-4 flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-600 flex items-center justify-center flex-shrink-0">
            <Fingerprint className="w-6 h-6 text-white" />
          </div>
          <div className="flex-1">
            <h4 className="text-sm font-bold text-teal-900 mb-1">Finger Signing Enabled</h4>
            <p className="text-xs text-teal-700 leading-relaxed">
              Your device supports touch input. You can create and apply signatures by drawing directly on the signature pad with your finger. 
              For the best experience, use the full-screen mode which provides a larger signing area.
            </p>
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatCard
          icon={<PenTool className="w-5 h-5" />}
          label="Saved Signatures"
          value={signatures.length.toString()}
          color="bg-indigo-50 text-indigo-600"
        />
        <StatCard
          icon={<ShieldCheck className="w-5 h-5" />}
          label="Active Signature"
          value={activeSignature ? 'Set' : 'None'}
          color={activeSignature ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}
        />
        <StatCard
          icon={<FileText className="w-5 h-5" />}
          label="Documents Signed"
          value={documentSigs.length.toString()}
          color="bg-blue-50 text-blue-600"
        />
        <StatCard
          icon={<History className="w-5 h-5" />}
          label="Last Signed"
          value={documentSigs.length > 0
            ? new Date(documentSigs[0].signed_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
            : 'Never'
          }
          color="bg-slate-50 text-slate-600"
        />
      </div>

      {/* Active Signature */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
              <PenTool className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Your Digital Signature</h3>
              <p className="text-xs text-slate-500">
                {isTouchDevice
                  ? 'Draw with your finger to create or update your signature'
                  : 'Used when signing prescriptions, payroll, board minutes, and reports'
                }
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={loadData}
              className="p-2.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              onClick={() => setShowCreate(true)}
              className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-4 py-2.5 rounded-xl font-medium text-sm transition-colors min-h-[44px]"
            >
              {isTouchDevice ? <Hand className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              {activeSignature
                ? (isTouchDevice ? 'Redraw Signature' : 'Update Signature')
                : (isTouchDevice ? 'Sign with Finger' : 'Create Signature')
              }
            </button>
          </div>
        </div>

        <div className="p-6">
          {activeSignature ? (
            <div className="flex flex-col md:flex-row items-center gap-6">
              <div className="flex-1 w-full">
                <div className="bg-slate-50 rounded-xl border border-slate-200 p-6 relative">
                  <div className="absolute top-3 right-3">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                      <CheckCircle2 className="w-3 h-3" /> ACTIVE
                    </span>
                  </div>
                  <div className="flex justify-center py-4">
                    <img
                      src={activeSignature.signature_data}
                      alt="Your signature"
                      className="max-h-24 object-contain"
                    />
                  </div>
                  <div className="border-t border-dashed border-slate-300 mt-4 pt-3">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>{currentUser?.full_name}</span>
                      <span>{currentUser?.title || currentUser?.role?.replace(/_/g, ' ')}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="md:w-64 w-full space-y-3">
                <DetailItem label="Type" value={activeSignature.signature_type === 'drawn' ? 'Hand-drawn' : activeSignature.signature_type === 'typed' ? 'Typed' : 'Uploaded'} />
                <DetailItem label="Input Method" value={isTouchDevice ? 'Finger / Touch' : 'Mouse / Stylus'} />
                <DetailItem label="Created" value={new Date(activeSignature.created_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })} />
                <DetailItem label="Last Updated" value={new Date(activeSignature.updated_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })} />
                <DetailItem label="Documents Signed" value={`${documentSigs.length} documents`} />
              </div>
            </div>
          ) : (
            <div className="text-center py-12">
              <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-4">
                {isTouchDevice ? (
                  <Hand className="w-8 h-8 text-slate-300" />
                ) : (
                  <PenTool className="w-8 h-8 text-slate-300" />
                )}
              </div>
              <h4 className="text-lg font-semibold text-slate-900 mb-2">No Signature Created</h4>
              <p className="text-sm text-slate-500 mb-4 max-w-md mx-auto">
                {isTouchDevice
                  ? 'Create your digital signature by drawing with your finger on the signature pad. Use full-screen mode for the best experience.'
                  : 'Create your digital signature to sign prescriptions, payroll documents, board minutes, and reports.'
                }
              </p>
              <button
                onClick={() => setShowCreate(true)}
                className="inline-flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-5 py-3 rounded-xl font-medium text-sm transition-colors min-h-[48px]"
              >
                {isTouchDevice ? <Hand className="w-4 h-4" /> : <PenTool className="w-4 h-4" />}
                {isTouchDevice ? 'Draw with Your Finger' : 'Create Your Signature'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Create/Update Signature Modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/60 z-[90] flex items-center justify-center p-4 backdrop-blur-sm" onClick={() => setShowCreate(false)}>
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
                  {isTouchDevice ? <Hand className="w-4 h-4 text-white" /> : <PenTool className="w-4 h-4 text-white" />}
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    {activeSignature ? 'Update Your Signature' : 'Create Your Signature'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {isTouchDevice
                      ? 'Use your finger to draw your signature below'
                      : 'Draw or type your signature below'
                    }
                  </p>
                </div>
              </div>
              <button onClick={() => setShowCreate(false)} className="text-slate-400 hover:text-slate-600 p-1 min-w-[44px] min-h-[44px] flex items-center justify-center">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <SignatureCanvas
                onSignatureChange={setNewSignatureData}
                initialSignature={null}
                allowFullscreen={true}
              />

              {/* Touch signing tips */}
              {isTouchDevice && (
                <div className="bg-blue-50 rounded-xl p-3 border border-blue-200">
                  <h5 className="text-xs font-semibold text-blue-800 mb-1.5 flex items-center gap-1.5">
                    <Hand className="w-3.5 h-3.5" />
                    Tips for Finger Signing
                  </h5>
                  <ul className="text-xs text-blue-700 space-y-1">
                    <li className="flex items-start gap-1.5">
                      <span className="w-1 h-1 rounded-full bg-blue-400 mt-1.5 flex-shrink-0" />
                      Use the full-screen mode for a larger signing area
                    </li>
                    <li className="flex items-start gap-1.5">
                      <span className="w-1 h-1 rounded-full bg-blue-400 mt-1.5 flex-shrink-0" />
                      Sign slowly for smoother, more natural results
                    </li>
                    <li className="flex items-start gap-1.5">
                      <span className="w-1 h-1 rounded-full bg-blue-400 mt-1.5 flex-shrink-0" />
                      Press harder for thicker lines, lighter for thin strokes
                    </li>
                    <li className="flex items-start gap-1.5">
                      <span className="w-1 h-1 rounded-full bg-blue-400 mt-1.5 flex-shrink-0" />
                      Use Undo to remove the last stroke if needed
                    </li>
                  </ul>
                </div>
              )}

              {activeSignature && (
                <div className="bg-amber-50 rounded-xl p-3 border border-amber-200 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-amber-800">
                    Updating your signature will replace the current active one. Previously signed documents will retain the original signature.
                  </p>
                </div>
              )}
            </div>
            <div className="px-6 py-4 border-t border-slate-100 flex gap-3">
              <button
                onClick={() => setShowCreate(false)}
                className="flex-1 px-4 py-3 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium text-sm min-h-[48px]"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveSignature}
                disabled={!newSignatureData || saving}
                className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-medium text-sm transition-all min-h-[48px] ${
                  newSignatureData && !saving
                    ? 'bg-teal-600 hover:bg-teal-700 text-white'
                    : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                }`}
              >
                {saving ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Saving...</>
                ) : (
                  <><Save className="w-4 h-4" /> Save Signature</>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Previous Signatures */}
      {inactiveSignatures.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h3 className="text-base font-bold text-slate-900">Previous Signatures</h3>
            <p className="text-xs text-slate-500">Inactive signatures from your history</p>
          </div>
          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {inactiveSignatures.map((sig) => (
              <div key={sig.id} className="bg-slate-50 rounded-xl border border-slate-200 p-4 relative group">
                <div className="flex justify-center py-2 mb-2">
                  <img src={sig.signature_data} alt="Previous signature" className="max-h-14 object-contain opacity-60" />
                </div>
                <p className="text-[10px] text-slate-400 text-center">
                  Created {new Date(sig.created_at).toLocaleDateString()}
                </p>
                <div className={`absolute top-2 right-2 flex gap-1 ${isTouchDevice ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'} transition-opacity`}>
                  <button
                    onClick={() => setPreviewSig(sig)}
                    className="p-2 rounded-lg bg-white border border-slate-200 text-slate-500 hover:text-blue-600 hover:border-blue-200 transition-colors min-w-[36px] min-h-[36px] flex items-center justify-center"
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleSetActive(sig.id)}
                    className="p-2 rounded-lg bg-white border border-slate-200 text-slate-500 hover:text-emerald-600 hover:border-emerald-200 transition-colors min-w-[36px] min-h-[36px] flex items-center justify-center"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setDeleteConfirm(sig.id)}
                    className="p-2 rounded-lg bg-white border border-slate-200 text-slate-500 hover:text-red-600 hover:border-red-200 transition-colors min-w-[36px] min-h-[36px] flex items-center justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Signing History */}
      {documentSigs.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <History className="w-5 h-5 text-slate-400" />
              Signing History
            </h3>
            <p className="text-xs text-slate-500">Recent documents you've signed</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-slate-50">
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase px-4 py-3">Document</th>
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase px-4 py-3">Type</th>
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase px-4 py-3">Signed At</th>
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase px-4 py-3 hidden md:table-cell">Hash</th>
                  <th className="text-center text-xs font-semibold text-slate-500 uppercase px-4 py-3">Signature</th>
                </tr>
              </thead>
              <tbody>
                {documentSigs.map((ds) => (
                  <tr key={ds.id} className="border-t border-slate-50 hover:bg-slate-50/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-slate-400" />
                        <span className="text-sm font-medium text-slate-900 truncate max-w-[200px]">
                          {ds.notes || `${documentTypeLabels[ds.document_type]} Document`}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${documentTypeColors[ds.document_type] || 'bg-slate-100 text-slate-600'}`}>
                        {documentTypeLabels[ds.document_type] || ds.document_type}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-600">
                      {new Date(ds.signed_at).toLocaleDateString('en-US', {
                        month: 'short', day: 'numeric', year: 'numeric',
                        hour: '2-digit', minute: '2-digit',
                      })}
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell">
                      <span className="text-[10px] font-mono text-slate-400 bg-slate-50 px-2 py-1 rounded">
                        {ds.signature_hash || '-'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex justify-center">
                        <img src={ds.signature_data} alt="Signature" className="max-h-8 object-contain" />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4" onClick={() => setDeleteConfirm(null)}>
          <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6" onClick={(e) => e.stopPropagation()}>
            <div className="text-center">
              <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
                <Trash2 className="w-6 h-6 text-red-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">Delete Signature?</h3>
              <p className="text-sm text-slate-500 mb-6">
                This will permanently delete this saved signature. Documents already signed with it will not be affected.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setDeleteConfirm(null)}
                  className="flex-1 px-4 py-3 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium text-sm min-h-[48px]"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleDelete(deleteConfirm)}
                  className="flex-1 px-4 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-medium text-sm transition-colors min-h-[48px]"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Signature Preview Modal */}
      {previewSig && (
        <div className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4" onClick={() => setPreviewSig(null)}>
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900">Signature Preview</h3>
              <button onClick={() => setPreviewSig(null)} className="text-slate-400 hover:text-slate-600 p-1 min-w-[44px] min-h-[44px] flex items-center justify-center">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-slate-50 rounded-xl border border-slate-200 p-6 mb-4">
              <img src={previewSig.signature_data} alt="Signature" className="max-h-32 mx-auto object-contain" />
            </div>
            <div className="space-y-2">
              <DetailItem label="Type" value={previewSig.signature_type} />
              <DetailItem label="Status" value={previewSig.is_active ? 'Active' : 'Inactive'} />
              <DetailItem label="Created" value={new Date(previewSig.created_at).toLocaleString()} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const StatCard: React.FC<{ icon: React.ReactNode; label: string; value: string; color: string }> = ({
  icon, label, value, color,
}) => (
  <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
    <div className="flex items-center gap-3">
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${color}`}>
        {icon}
      </div>
      <div>
        <p className="text-xs text-slate-500">{label}</p>
        <p className="text-lg font-bold text-slate-900">{value}</p>
      </div>
    </div>
  </div>
);

const DetailItem: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="flex justify-between items-center py-1.5 border-b border-slate-50 last:border-0">
    <span className="text-xs text-slate-500">{label}</span>
    <span className="text-xs font-medium text-slate-900 capitalize">{value}</span>
  </div>
);

export default SignatureManagement;
