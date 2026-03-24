import { supabase } from '@/lib/supabase';

export type AuditAction =
  | 'created'
  | 'edited'
  | 'signed'
  | 'dispensed'
  | 'pdf_exported'
  | 'emailed'
  | 'viewed'
  | 'printed'
  | 'status_changed'
  | 'signature_added';

export interface AuditEntry {
  id: string;
  prescription_id: string;
  action: AuditAction;
  user_id: string | null;
  user_name: string;
  user_role: string | null;
  ip_address: string | null;
  metadata: Record<string, any>;
  notes: string | null;
  created_at: string;
}

export interface LogAuditParams {
  action: AuditAction;
  prescriptionId: string;
  userId?: string;
  userName: string;
  userRole?: string;
  metadata?: Record<string, any>;
  notes?: string;
}

/**
 * Log an audit event for a prescription.
 * First tries the edge function (which captures IP address server-side),
 * then falls back to direct database insert if the edge function fails.
 */
export async function logPrescriptionAudit(params: LogAuditParams): Promise<AuditEntry | null> {
  try {
    const { data, error } = await supabase.functions.invoke('prescription-audit', {
      body: {
        action: params.action,
        prescription_id: params.prescriptionId,
        user_id: params.userId || null,
        user_name: params.userName,
        user_role: params.userRole || null,
        metadata: params.metadata || {},
        notes: params.notes || null,
      },
    });

    if (!error && data?.audit_entry) {
      return data.audit_entry;
    }

    // Fallback: direct database insert (no IP capture)
    const { data: fallbackData, error: fallbackError } = await supabase
      .from('prescription_audit_log')
      .insert({
        prescription_id: params.prescriptionId,
        action: params.action,
        user_id: params.userId || null,
        user_name: params.userName,
        user_role: params.userRole || null,
        ip_address: null,
        metadata: params.metadata || {},
        notes: params.notes || null,
      })
      .select()
      .single();

    if (fallbackError) {
      console.error('Audit log fallback error:', fallbackError);
      return null;
    }

    return fallbackData as AuditEntry;
  } catch (err) {
    console.error('Failed to log audit:', err);
    try {
      const { data } = await supabase
        .from('prescription_audit_log')
        .insert({
          prescription_id: params.prescriptionId,
          action: params.action,
          user_id: params.userId || null,
          user_name: params.userName,
          user_role: params.userRole || null,
          ip_address: null,
          metadata: params.metadata || {},
          notes: params.notes || null,
        })
        .select()
        .single();
      return data as AuditEntry | null;
    } catch {
      return null;
    }
  }
}

/**
 * Fetch all audit entries for a specific prescription, ordered by most recent first.
 */
export async function fetchPrescriptionAuditLog(prescriptionId: string): Promise<AuditEntry[]> {
  const { data, error } = await supabase
    .from('prescription_audit_log')
    .select('*')
    .eq('prescription_id', prescriptionId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Failed to fetch audit log:', error);
    return [];
  }

  return (data || []) as AuditEntry[];
}

/**
 * Get human-readable label and color config for each audit action.
 */
export function getAuditActionConfig(action: AuditAction): {
  label: string;
  description: string;
  color: string;
  bgColor: string;
  borderColor: string;
  dotColor: string;
  icon: string;
} {
  const configs: Record<AuditAction, ReturnType<typeof getAuditActionConfig>> = {
    created: {
      label: 'Prescription Created',
      description: 'A new prescription was created',
      color: 'text-blue-700',
      bgColor: 'bg-blue-50',
      borderColor: 'border-blue-200',
      dotColor: 'bg-blue-500',
      icon: 'plus-circle',
    },
    edited: {
      label: 'Prescription Edited',
      description: 'Prescription details were modified',
      color: 'text-amber-700',
      bgColor: 'bg-amber-50',
      borderColor: 'border-amber-200',
      dotColor: 'bg-amber-500',
      icon: 'edit',
    },
    signed: {
      label: 'Digitally Signed',
      description: 'Prescription was digitally signed',
      color: 'text-emerald-700',
      bgColor: 'bg-emerald-50',
      borderColor: 'border-emerald-200',
      dotColor: 'bg-emerald-500',
      icon: 'shield-check',
    },
    dispensed: {
      label: 'Marked as Dispensed',
      description: 'Prescription was marked as dispensed',
      color: 'text-indigo-700',
      bgColor: 'bg-indigo-50',
      borderColor: 'border-indigo-200',
      dotColor: 'bg-indigo-500',
      icon: 'package',
    },
    pdf_exported: {
      label: 'PDF Exported',
      description: 'Prescription was exported as PDF',
      color: 'text-teal-700',
      bgColor: 'bg-teal-50',
      borderColor: 'border-teal-200',
      dotColor: 'bg-teal-500',
      icon: 'file-down',
    },
    emailed: {
      label: 'Emailed',
      description: 'Prescription was sent via email',
      color: 'text-purple-700',
      bgColor: 'bg-purple-50',
      borderColor: 'border-purple-200',
      dotColor: 'bg-purple-500',
      icon: 'mail',
    },
    viewed: {
      label: 'Viewed',
      description: 'Prescription was viewed',
      color: 'text-slate-600',
      bgColor: 'bg-slate-50',
      borderColor: 'border-slate-200',
      dotColor: 'bg-slate-400',
      icon: 'eye',
    },
    printed: {
      label: 'Printed',
      description: 'Prescription was printed',
      color: 'text-gray-700',
      bgColor: 'bg-gray-50',
      borderColor: 'border-gray-200',
      dotColor: 'bg-gray-500',
      icon: 'printer',
    },
    status_changed: {
      label: 'Status Changed',
      description: 'Prescription status was updated',
      color: 'text-orange-700',
      bgColor: 'bg-orange-50',
      borderColor: 'border-orange-200',
      dotColor: 'bg-orange-500',
      icon: 'refresh-cw',
    },
    signature_added: {
      label: 'Signature Added',
      description: 'A digital signature was added',
      color: 'text-green-700',
      bgColor: 'bg-green-50',
      borderColor: 'border-green-200',
      dotColor: 'bg-green-500',
      icon: 'pen-tool',
    },
  };

  return configs[action] || configs.viewed;
}
