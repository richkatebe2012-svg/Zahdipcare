import React, { useState, useEffect } from 'react';
import { useAppContext } from '@/contexts/AppContext';
import { supabase } from '@/lib/supabase';
import { toast } from '@/components/ui/use-toast';
import SignatureCanvas from './SignatureCanvas';
import type { DocumentType, DigitalSignature } from '@/types';
import {
  X, PenTool, ShieldCheck, FileText, Clock, AlertTriangle, Loader2, Hand, Maximize2
} from 'lucide-react';

interface SignDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSigned?: () => void;
  documentType: DocumentType;
  documentId: string;
  documentTitle: string;
  documentDescription?: string;
}

const SignDocumentModal: React.FC<SignDocumentModalProps> = ({
  isOpen,
  onClose,
  onSigned,
  documentType,
  documentId,
  documentTitle,
  documentDescription,
}) => {
  const { currentUser } = useAppContext();
  const [signatureData, setSignatureData] = useState<string | null>(null);
  const [savedSignature, setSavedSignature] = useState<DigitalSignature | null>(null);
  const [useSaved, setUseSaved] = useState(false);
  const [notes, setNotes] = useState('');
  const [signing, setSigning] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [loadingSaved, setLoadingSaved] = useState(true);
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  useEffect(() => {
    setIsTouchDevice(
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      (window.matchMedia && window.matchMedia('(pointer: coarse)').matches)
    );
  }, []);

  useEffect(() => {
    if (isOpen && currentUser) {
      loadSavedSignature();
    }
  }, [isOpen, currentUser]);

  // Prevent background scroll when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      return () => { document.body.style.overflow = ''; };
    }
  }, [isOpen]);

  const loadSavedSignature = async () => {
    if (!currentUser) return;
    setLoadingSaved(true);
    const { data } = await supabase
      .from('digital_signatures')
      .select('*')
      .eq('user_id', currentUser.id)
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();
    if (data) {
      setSavedSignature(data as DigitalSignature);
      setUseSaved(true);
      setSignatureData(data.signature_data);
    }
    setLoadingSaved(false);
  };

  const generateHash = (data: string): string => {
    let hash = 0;
    for (let i = 0; i < data.length; i++) {
      const char = data.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    const timestamp = Date.now().toString(36);
    return `SIG-${Math.abs(hash).toString(16).toUpperCase().padStart(8, '0')}-${timestamp.toUpperCase()}`;
  };

  const handleSign = async () => {
    if (!currentUser || !signatureData || !agreed) return;

    setSigning(true);
    try {
      const sigHash = generateHash(signatureData + currentUser.id + documentId);

      const { error } = await supabase.from('document_signatures').insert({
        document_type: documentType,
        document_id: documentId,
        signer_id: currentUser.id,
        signer_name: currentUser.full_name,
        signer_role: currentUser.role,
        signer_title: currentUser.title || currentUser.role.replace(/_/g, ' '),
        signature_data: signatureData,
        signature_hash: sigHash,
        signed_at: new Date().toISOString(),
        notes: notes || null,
      });

      if (error) throw error;

      toast({
        title: 'Document Signed',
        description: `${documentTitle} has been digitally signed. Hash: ${sigHash}`,
      });

      onSigned?.();
      onClose();
    } catch (err: any) {
      toast({
        title: 'Signing Failed',
        description: err.message || 'Could not sign document. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setSigning(false);
    }
  };

  if (!isOpen) return null;

  const documentTypeLabels: Record<DocumentType, string> = {
    prescription: 'Prescription',
    payroll: 'Payroll Document',
    board_minutes: 'Board Minutes',
    report: 'Report',
    cashbook: 'Cashbook Entry',
    other: 'Document',
  };

  const documentTypeColors: Record<DocumentType, string> = {
    prescription: 'bg-blue-100 text-blue-700',
    payroll: 'bg-purple-100 text-purple-700',
    board_minutes: 'bg-amber-100 text-amber-700',
    report: 'bg-teal-100 text-teal-700',
    cashbook: 'bg-green-100 text-green-700',
    other: 'bg-slate-100 text-slate-700',
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-[90] flex items-center justify-center p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        className="bg-white rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-slate-100 px-6 py-4 rounded-t-2xl z-10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
                <PenTool className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">Sign Document</h3>
                <p className="text-xs text-slate-500">
                  {isTouchDevice ? 'Sign with your finger on the pad' : 'Apply your digital signature'}
                </p>
              </div>
            </div>
            <button onClick={onClose} className="text-slate-400 hover:text-slate-600 transition-colors p-1 min-w-[44px] min-h-[44px] flex items-center justify-center">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="px-6 py-5 space-y-5">
          {/* Document Info */}
          <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
            <div className="flex items-start gap-3">
              <FileText className="w-5 h-5 text-slate-400 flex-shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${documentTypeColors[documentType]}`}>
                    {documentTypeLabels[documentType]}
                  </span>
                </div>
                <p className="text-sm font-semibold text-slate-900">{documentTitle}</p>
                {documentDescription && (
                  <p className="text-xs text-slate-500 mt-1">{documentDescription}</p>
                )}
                <div className="flex items-center gap-1 mt-2 text-xs text-slate-400">
                  <Clock className="w-3 h-3" />
                  {new Date().toLocaleString()}
                </div>
              </div>
            </div>
          </div>

          {/* Signer Info */}
          <div className="flex items-center gap-3 p-3 rounded-xl bg-teal-50 border border-teal-100">
            <div className="w-9 h-9 rounded-full bg-teal-600 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
              {currentUser?.full_name.charAt(0)}
            </div>
            <div>
              <p className="text-sm font-medium text-teal-900">{currentUser?.full_name}</p>
              <p className="text-xs text-teal-600">{currentUser?.title || currentUser?.role?.replace(/_/g, ' ')}</p>
            </div>
          </div>

          {/* Signature Source Selection */}
          {savedSignature && (
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setUseSaved(true);
                  setSignatureData(savedSignature.signature_data);
                }}
                className={`flex-1 flex items-center justify-center gap-2 px-3 py-3 rounded-xl text-sm font-medium transition-all border min-h-[48px] ${
                  useSaved
                    ? 'bg-teal-50 border-teal-300 text-teal-700'
                    : 'border-slate-200 text-slate-500 hover:bg-slate-50'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                Use Saved
              </button>
              <button
                onClick={() => {
                  setUseSaved(false);
                  setSignatureData(null);
                }}
                className={`flex-1 flex items-center justify-center gap-2 px-3 py-3 rounded-xl text-sm font-medium transition-all border min-h-[48px] ${
                  !useSaved
                    ? 'bg-teal-50 border-teal-300 text-teal-700'
                    : 'border-slate-200 text-slate-500 hover:bg-slate-50'
                }`}
              >
                {isTouchDevice ? <Hand className="w-4 h-4" /> : <PenTool className="w-4 h-4" />}
                {isTouchDevice ? 'Sign with Finger' : 'Draw New'}
              </button>
            </div>
          )}

          {/* Signature Area */}
          {loadingSaved ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 text-teal-600 animate-spin" />
            </div>
          ) : useSaved && savedSignature ? (
            <div className="bg-white rounded-xl border-2 border-slate-200 p-6">
              <p className="text-xs text-slate-500 mb-3 font-medium">Your saved signature:</p>
              <div className="flex justify-center">
                <img
                  src={savedSignature.signature_data}
                  alt="Saved signature"
                  className="max-h-20 object-contain"
                />
              </div>
              <p className="text-[10px] text-slate-400 mt-3 text-center">
                Saved on {new Date(savedSignature.created_at).toLocaleDateString()}
              </p>
            </div>
          ) : (
            <div>
              <SignatureCanvas
                onSignatureChange={setSignatureData}
                compact={!isTouchDevice}
                allowFullscreen={true}
              />
            </div>
          )}

          {/* Notes */}
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">Notes (optional)</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add any notes about this signature..."
              className={`w-full px-4 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none text-sm min-h-[60px] resize-none ${
                isTouchDevice ? 'py-3 text-base' : 'py-2.5'
              }`}
            />
          </div>

          {/* Legal Agreement */}
          <div className="bg-amber-50 rounded-xl p-4 border border-amber-200">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-xs text-amber-800 leading-relaxed">
                  By signing this document, I confirm that I am <strong>{currentUser?.full_name}</strong> and
                  that I have reviewed the contents of this {documentTypeLabels[documentType].toLowerCase()}.
                  This digital signature carries the same legal weight as a handwritten signature.
                </p>
                <label className="flex items-center gap-3 mt-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreed}
                    onChange={(e) => setAgreed(e.target.checked)}
                    className="w-5 h-5 rounded border-amber-300 text-teal-600 focus:ring-teal-500"
                  />
                  <span className="text-xs font-medium text-amber-900">
                    I agree to sign this document digitally
                  </span>
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 bg-white border-t border-slate-100 px-6 py-4 rounded-b-2xl flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-3 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium text-sm transition-colors min-h-[48px]"
          >
            Cancel
          </button>
          <button
            onClick={handleSign}
            disabled={!signatureData || !agreed || signing}
            className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-medium text-sm transition-all min-h-[48px] ${
              signatureData && agreed && !signing
                ? 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white shadow-lg shadow-indigo-200'
                : 'bg-slate-100 text-slate-400 cursor-not-allowed'
            }`}
          >
            {signing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Signing...
              </>
            ) : (
              <>
                <PenTool className="w-4 h-4" />
                Apply Signature
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default SignDocumentModal;
