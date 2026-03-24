import React, { useState, useEffect } from 'react';
import { useAppContext } from '@/contexts/AppContext';
import { supabase } from '@/lib/supabase';
import { toast } from '@/components/ui/use-toast';
import { logPrescriptionAudit } from '@/lib/prescriptionAudit';
import type { Client, Prescription } from '@/types';
import {
  X, Save, Loader2, User, Search, Stethoscope, Bug, Pill,
  ClipboardList, CalendarDays, AlertCircle, ChevronDown
} from 'lucide-react';

interface PrescriptionFormProps {
  onClose: () => void;
  onSaved: (prescription: Prescription) => void;
  editPrescription?: Prescription | null;
  preselectedClientId?: string | null;
}

const PrescriptionForm: React.FC<PrescriptionFormProps> = ({
  onClose,
  onSaved,
  editPrescription = null,
  preselectedClientId = null,
}) => {
  const { currentUser } = useAppContext();
  const [clients, setClients] = useState<Client[]>([]);
  const [clientSearch, setClientSearch] = useState('');
  const [showClientDropdown, setShowClientDropdown] = useState(false);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [saving, setSaving] = useState(false);
  const [loadingClients, setLoadingClients] = useState(true);

  const [form, setForm] = useState({
    diagnosis: editPrescription?.diagnosis || '',
    infection_assessment: editPrescription?.infection_assessment || '',
    medication: editPrescription?.medication || '',
    instructions: editPrescription?.instructions || '',
    follow_up_date: editPrescription?.follow_up_date || '',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    loadClients();
  }, []);

  useEffect(() => {
    if (editPrescription?.clients) {
      setSelectedClient(editPrescription.clients);
    }
  }, [editPrescription]);

  const loadClients = async () => {
    setLoadingClients(true);
    const { data } = await supabase
      .from('clients')
      .select('*')
      .order('full_name', { ascending: true });
    if (data) {
      setClients(data as Client[]);
      if (preselectedClientId) {
        const found = data.find((c: any) => c.id === preselectedClientId);
        if (found) setSelectedClient(found as Client);
      }
    }
    setLoadingClients(false);
  };

  const filteredClients = clients.filter(c =>
    c.full_name.toLowerCase().includes(clientSearch.toLowerCase()) ||
    (c.phone && c.phone.includes(clientSearch)) ||
    (c.email && c.email.toLowerCase().includes(clientSearch.toLowerCase()))
  );

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (!selectedClient) newErrors.client = 'Please select a client';
    if (!form.diagnosis.trim()) newErrors.diagnosis = 'Diagnosis is required';
    if (!form.medication.trim()) newErrors.medication = 'Medication is required';
    if (!form.instructions.trim()) newErrors.instructions = 'Instructions are required';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    if (!validate() || !currentUser || !selectedClient) return;

    setSaving(true);
    try {
      const payload = {
        client_id: selectedClient.id,
        prescribed_by: currentUser.id,
        diagnosis: form.diagnosis.trim(),
        infection_assessment: form.infection_assessment.trim() || null,
        medication: form.medication.trim(),
        instructions: form.instructions.trim(),
        follow_up_date: form.follow_up_date || null,
        status: 'draft',
      };

      if (editPrescription) {
        const { data, error } = await supabase
          .from('prescriptions')
          .update(payload)
          .eq('id', editPrescription.id)
          .select('*, clients(*)')
          .single();
        if (error) throw error;
        toast({ title: 'Prescription Updated', description: 'Changes have been saved.' });

        // Log edit audit event
        await logPrescriptionAudit({
          action: 'edited',
          prescriptionId: editPrescription.id,
          userId: currentUser.id,
          userName: currentUser.full_name,
          userRole: currentUser.role,
          metadata: {
            client_name: selectedClient.full_name,
            fields_changed: Object.keys(form).filter(
              key => form[key as keyof typeof form] !== (editPrescription as any)?.[key]
            ),
          },
          notes: `Prescription edited by ${currentUser.full_name}`,
        });

        onSaved(data as Prescription);
      } else {
        const { data, error } = await supabase
          .from('prescriptions')
          .insert(payload)
          .select('*, clients(*)')
          .single();
        if (error) throw error;
        toast({ title: 'Prescription Created', description: `Prescription for ${selectedClient.full_name} has been created.` });

        // Log create audit event
        await logPrescriptionAudit({
          action: 'created',
          prescriptionId: data.id,
          userId: currentUser.id,
          userName: currentUser.full_name,
          userRole: currentUser.role,
          metadata: {
            client_name: selectedClient.full_name,
            client_id: selectedClient.id,
            diagnosis: form.diagnosis.trim().substring(0, 100),
            medication: form.medication.trim().substring(0, 100),
            has_infection: !!form.infection_assessment && !form.infection_assessment.toLowerCase().includes('no infection'),
            has_follow_up: !!form.follow_up_date,
          },
          notes: `New prescription created for ${selectedClient.full_name}`,
        });

        onSaved(data as Prescription);
      }
    } catch (err: any) {
      toast({
        title: 'Error',
        description: err.message || 'Failed to save prescription.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const infectionOptions = [
    'No infection detected',
    'Mild otitis externa',
    'Moderate otitis externa',
    'Severe otitis externa',
    'Acute otitis media',
    'Chronic otitis media',
    'Otitis media with effusion',
    'Fungal ear infection (otomycosis)',
    'Perichondritis',
    'Mastoiditis',
    'Other (specify in notes)',
  ];

  return (
    <div className="fixed inset-0 bg-black/60 z-[80] flex items-center justify-center p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[92vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-gradient-to-r from-blue-50 to-indigo-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center">
              <Stethoscope className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                {editPrescription ? 'Edit Prescription' : 'New Prescription'}
              </h3>
              <p className="text-xs text-slate-500">
                Prescriber: {currentUser?.full_name} ({currentUser?.title || currentUser?.role?.replace(/_/g, ' ')})
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 p-2 rounded-xl hover:bg-white/80 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Client Selection */}
          <div>
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-2">
              <User className="w-4 h-4 text-blue-500" />
              Client <span className="text-red-500">*</span>
            </label>
            {selectedClient ? (
              <div className="flex items-center gap-3 p-3 rounded-xl bg-blue-50 border border-blue-200">
                <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center text-white font-bold text-sm">
                  {selectedClient.full_name.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-900">{selectedClient.full_name}</p>
                  <p className="text-xs text-slate-500">
                    {selectedClient.phone || selectedClient.email || 'No contact info'}
                    {selectedClient.gender ? ` · ${selectedClient.gender}` : ''}
                  </p>
                </div>
                {!editPrescription && (
                  <button
                    onClick={() => { setSelectedClient(null); setClientSearch(''); }}
                    className="text-xs text-blue-600 hover:text-blue-800 font-medium px-3 py-1.5 rounded-lg hover:bg-blue-100 transition-colors"
                  >
                    Change
                  </button>
                )}
              </div>
            ) : (
              <div className="relative">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    value={clientSearch}
                    onChange={(e) => { setClientSearch(e.target.value); setShowClientDropdown(true); }}
                    onFocus={() => setShowClientDropdown(true)}
                    placeholder="Search client by name, phone, or email..."
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none text-sm"
                  />
                  {loadingClients && (
                    <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 animate-spin" />
                  )}
                </div>
                {showClientDropdown && filteredClients.length > 0 && (
                  <div className="absolute z-20 w-full mt-1 bg-white rounded-xl border border-slate-200 shadow-xl max-h-48 overflow-y-auto">
                    {filteredClients.slice(0, 20).map((client) => (
                      <button
                        key={client.id}
                        onClick={() => {
                          setSelectedClient(client);
                          setShowClientDropdown(false);
                          setClientSearch('');
                          setErrors((prev) => ({ ...prev, client: '' }));
                        }}
                        className="w-full flex items-center gap-3 px-4 py-3 hover:bg-slate-50 transition-colors text-left border-b border-slate-50 last:border-0"
                      >
                        <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center text-xs font-bold text-slate-600">
                          {client.full_name.charAt(0)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-slate-900 truncate">{client.full_name}</p>
                          <p className="text-xs text-slate-500 truncate">
                            {client.phone || client.email || 'No contact'}
                            {client.milestone ? ` · ${client.milestone}` : ''}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
                {showClientDropdown && clientSearch && filteredClients.length === 0 && !loadingClients && (
                  <div className="absolute z-20 w-full mt-1 bg-white rounded-xl border border-slate-200 shadow-xl p-4 text-center">
                    <p className="text-sm text-slate-500">No clients found matching "{clientSearch}"</p>
                  </div>
                )}
              </div>
            )}
            {errors.client && (
              <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" /> {errors.client}
              </p>
            )}
          </div>

          {/* Diagnosis */}
          <div>
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-2">
              <Stethoscope className="w-4 h-4 text-indigo-500" />
              Diagnosis <span className="text-red-500">*</span>
            </label>
            <textarea
              value={form.diagnosis}
              onChange={(e) => { setForm({ ...form, diagnosis: e.target.value }); setErrors({ ...errors, diagnosis: '' }); }}
              placeholder="Enter clinical diagnosis (e.g., Bilateral sensorineural hearing loss, Conductive hearing loss - left ear)..."
              className={`w-full px-4 py-3 rounded-xl border ${errors.diagnosis ? 'border-red-300 ring-2 ring-red-100' : 'border-slate-300'} focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none text-sm min-h-[80px] resize-none`}
            />
            {errors.diagnosis && (
              <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" /> {errors.diagnosis}
              </p>
            )}
          </div>

          {/* Infection Assessment */}
          <div>
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-2">
              <Bug className="w-4 h-4 text-amber-500" />
              Infection Assessment
            </label>
            <div className="relative">
              <select
                value={form.infection_assessment}
                onChange={(e) => setForm({ ...form, infection_assessment: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none text-sm appearance-none bg-white pr-10"
              >
                <option value="">Select infection status...</option>
                {infectionOptions.map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            </div>
            {form.infection_assessment === 'Other (specify in notes)' && (
              <textarea
                value={form.infection_assessment === 'Other (specify in notes)' ? '' : form.infection_assessment}
                onChange={(e) => setForm({ ...form, infection_assessment: e.target.value })}
                placeholder="Describe the infection..."
                className="w-full mt-2 px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none text-sm min-h-[60px] resize-none"
              />
            )}
          </div>

          {/* Medication */}
          <div>
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-2">
              <Pill className="w-4 h-4 text-green-500" />
              Medication <span className="text-red-500">*</span>
            </label>
            <textarea
              value={form.medication}
              onChange={(e) => { setForm({ ...form, medication: e.target.value }); setErrors({ ...errors, medication: '' }); }}
              placeholder="List prescribed medications with dosages (e.g., Amoxicillin 500mg TDS x 7 days, Ciprofloxacin ear drops 3 drops BD x 5 days)..."
              className={`w-full px-4 py-3 rounded-xl border ${errors.medication ? 'border-red-300 ring-2 ring-red-100' : 'border-slate-300'} focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none text-sm min-h-[80px] resize-none`}
            />
            {errors.medication && (
              <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" /> {errors.medication}
              </p>
            )}
          </div>

          {/* Instructions */}
          <div>
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-2">
              <ClipboardList className="w-4 h-4 text-purple-500" />
              Patient Instructions <span className="text-red-500">*</span>
            </label>
            <textarea
              value={form.instructions}
              onChange={(e) => { setForm({ ...form, instructions: e.target.value }); setErrors({ ...errors, instructions: '' }); }}
              placeholder="Instructions for the patient (e.g., Take medication after meals, Keep ears dry, Return if symptoms worsen)..."
              className={`w-full px-4 py-3 rounded-xl border ${errors.instructions ? 'border-red-300 ring-2 ring-red-100' : 'border-slate-300'} focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none text-sm min-h-[80px] resize-none`}
            />
            {errors.instructions && (
              <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" /> {errors.instructions}
              </p>
            )}
          </div>

          {/* Follow-up Date */}
          <div>
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-2">
              <CalendarDays className="w-4 h-4 text-teal-500" />
              Follow-up Date
            </label>
            <input
              type="date"
              value={form.follow_up_date}
              onChange={(e) => setForm({ ...form, follow_up_date: e.target.value })}
              min={new Date().toISOString().split('T')[0]}
              className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none text-sm"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-slate-100 px-6 py-4 bg-slate-50/50 flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-3 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium text-sm transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-medium text-sm transition-all shadow-lg shadow-blue-200 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                {editPrescription ? 'Update Prescription' : 'Create Prescription'}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default PrescriptionForm;
