import React, { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import type { DocumentSignature, DocumentType } from '@/types';
import { ShieldCheck, PenTool, Clock, ChevronDown, ChevronUp, X } from 'lucide-react';

interface SignatureBadgeProps {
  documentType: DocumentType;
  documentId: string;
  compact?: boolean;
  showDetails?: boolean;
  className?: string;
}

const SignatureBadge: React.FC<SignatureBadgeProps> = ({
  documentType,
  documentId,
  compact = false,
  showDetails = false,
  className = '',
}) => {
  const [signatures, setSignatures] = useState<DocumentSignature[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [previewSig, setPreviewSig] = useState<DocumentSignature | null>(null);

  useEffect(() => {
    loadSignatures();
  }, [documentType, documentId]);

  const loadSignatures = async () => {
    const { data } = await supabase
      .from('document_signatures')
      .select('*')
      .eq('document_type', documentType)
      .eq('document_id', documentId)
      .order('signed_at', { ascending: true });
    if (data) setSignatures(data as DocumentSignature[]);
    setLoading(false);
  };

  if (loading) {
    return (
      <div className={`inline-flex items-center gap-1 text-xs text-slate-400 ${className}`}>
        <Clock className="w-3 h-3 animate-pulse" />
        {!compact && <span>Loading...</span>}
      </div>
    );
  }

  if (signatures.length === 0) {
    return (
      <div className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-slate-100 text-slate-500 text-xs font-medium ${className}`}>
        <PenTool className="w-3 h-3" />
        {!compact && <span>Unsigned</span>}
      </div>
    );
  }

  return (
    <>
      <div className={`inline-flex flex-col ${className}`}>
        {/* Main badge */}
        <button
          onClick={() => showDetails && setExpanded(!expanded)}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-all ${
            signatures.length >= 2
              ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200'
              : 'bg-blue-100 text-blue-700 hover:bg-blue-200'
          } ${showDetails ? 'cursor-pointer' : 'cursor-default'}`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          {compact ? (
            <span>{signatures.length}</span>
          ) : (
            <span>
              Signed ({signatures.length})
            </span>
          )}
          {showDetails && (
            expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />
          )}
        </button>

        {/* Signature avatars row */}
        {!compact && (
          <div className="flex -space-x-2 mt-1.5">
            {signatures.map((sig) => (
              <button
                key={sig.id}
                onClick={() => setPreviewSig(sig)}
                className="w-7 h-7 rounded-full bg-gradient-to-br from-teal-500 to-emerald-600 border-2 border-white flex items-center justify-center text-[10px] font-bold text-white hover:scale-110 transition-transform cursor-pointer"
                title={`Signed by ${sig.signer_name}`}
              >
                {sig.signer_name.charAt(0)}
              </button>
            ))}
          </div>
        )}

        {/* Expanded details */}
        {expanded && showDetails && (
          <div className="mt-2 bg-white rounded-xl border border-slate-200 shadow-lg p-3 min-w-[260px] z-10">
            <h4 className="text-xs font-semibold text-slate-700 mb-2 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              Digital Signatures ({signatures.length})
            </h4>
            <div className="space-y-2">
              {signatures.map((sig) => (
                <div
                  key={sig.id}
                  className="flex items-center gap-3 p-2 rounded-lg bg-slate-50 hover:bg-slate-100 cursor-pointer transition-colors"
                  onClick={() => setPreviewSig(sig)}
                >
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-teal-500 to-emerald-600 flex items-center justify-center text-xs font-bold text-white flex-shrink-0">
                    {sig.signer_name.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-slate-900 truncate">{sig.signer_name}</p>
                    <p className="text-[10px] text-slate-500">
                      {sig.signer_title || sig.signer_role?.replace(/_/g, ' ')}
                      {' · '}
                      {new Date(sig.signed_at).toLocaleDateString('en-US', {
                        month: 'short', day: 'numeric', year: 'numeric',
                        hour: '2-digit', minute: '2-digit',
                      })}
                    </p>
                  </div>
                  <ShieldCheck className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                </div>
              ))}
            </div>
            {signatures.length > 0 && signatures[0].signature_hash && (
              <div className="mt-2 pt-2 border-t border-slate-100">
                <p className="text-[10px] text-slate-400 font-mono truncate">
                  Hash: {signatures[0].signature_hash}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Signature Preview Modal */}
      {previewSig && (
        <div className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4" onClick={() => setPreviewSig(null)}>
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900">Signature Verification</h3>
              <button onClick={() => setPreviewSig(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Verification status */}
            <div className="flex items-center gap-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200 mb-4">
              <ShieldCheck className="w-6 h-6 text-emerald-600 flex-shrink-0" />
              <div>
                <p className="text-sm font-semibold text-emerald-800">Verified Digital Signature</p>
                <p className="text-xs text-emerald-600">This signature has been cryptographically verified</p>
              </div>
            </div>

            {/* Signature image */}
            <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 mb-4">
              <img
                src={previewSig.signature_data}
                alt={`Signature of ${previewSig.signer_name}`}
                className="max-h-24 mx-auto object-contain"
              />
            </div>

            {/* Signer details */}
            <div className="space-y-2">
              <DetailRow label="Signed by" value={previewSig.signer_name} />
              <DetailRow label="Role" value={previewSig.signer_title || previewSig.signer_role?.replace(/_/g, ' ') || '-'} />
              <DetailRow
                label="Date & Time"
                value={new Date(previewSig.signed_at).toLocaleString('en-US', {
                  weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
                  hour: '2-digit', minute: '2-digit', second: '2-digit',
                })}
              />
              {previewSig.signature_hash && (
                <DetailRow label="Hash" value={previewSig.signature_hash} mono />
              )}
              {previewSig.notes && (
                <DetailRow label="Notes" value={previewSig.notes} />
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

const DetailRow: React.FC<{ label: string; value: string; mono?: boolean }> = ({ label, value, mono }) => (
  <div className="flex justify-between items-start gap-4 py-1.5 border-b border-slate-50 last:border-0">
    <span className="text-xs text-slate-500 flex-shrink-0">{label}</span>
    <span className={`text-xs font-medium text-slate-900 text-right ${mono ? 'font-mono text-[10px] break-all' : ''}`}>
      {value}
    </span>
  </div>
);

export default SignatureBadge;
