import React, { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { toast } from '@/components/ui/use-toast';
import type { Client } from '@/types';
import {
  Search, Users, Plus, X, UserPlus, Phone, Mail,
  ChevronRight, CheckCircle2, ArrowLeft
} from 'lucide-react';

interface ClientSelectorProps {
  onSelectClient: (client: Client) => void;
  onBack: () => void;
}

const ClientSelector: React.FC<ClientSelectorProps> = ({ onSelectClient, onBack }) => {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [showRegister, setShowRegister] = useState(false);
  const [registering, setRegistering] = useState(false);

  const [formData, setFormData] = useState({
    full_name: '',
    phone: '',
    email: '',
    gender: '',
    date_of_birth: '',
  });

  useEffect(() => {
    loadClients();
  }, []);

  const loadClients = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('clients')
      .select('*')
      .order('full_name', { ascending: true });
    if (data) setClients(data);
    setLoading(false);
  };

  const filteredClients = clients.filter(c => {
    const q = searchQuery.toLowerCase();
    return (
      c.full_name.toLowerCase().includes(q) ||
      c.phone?.includes(q) ||
      c.email?.toLowerCase().includes(q)
    );
  });

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.full_name.trim()) {
      toast({ title: 'Name Required', description: 'Please enter the client\'s full name.', variant: 'destructive' });
      return;
    }
    setRegistering(true);

    const { data, error } = await supabase
      .from('clients')
      .insert({
        full_name: formData.full_name.trim(),
        phone: formData.phone || null,
        email: formData.email || null,
        gender: formData.gender || null,
        date_of_birth: formData.date_of_birth || null,
        milestone: 'registration',
        is_vulnerable: false,
        vulnerability_reasons: [],
        fee_exempt: false,
      })
      .select()
      .single();

    if (error || !data) {
      toast({ title: 'Registration Failed', description: 'Could not register client.', variant: 'destructive' });
      setRegistering(false);
      return;
    }

    toast({ title: 'Client Registered', description: `${data.full_name} has been registered.` });
    onSelectClient(data as Client);
    setRegistering(false);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          onClick={onBack}
          className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition-colors"
        >
          <ArrowLeft className="w-5 h-5 text-slate-600" />
        </button>
        <div>
          <h3 className="text-lg font-bold text-slate-900">Select Client</h3>
          <p className="text-sm text-slate-500">Choose an existing client or register a walk-in</p>
        </div>
      </div>

      {!showRegister ? (
        <>
          {/* Search & Register */}
          <div className="flex gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name, phone, or email..."
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none text-sm"
                autoFocus
              />
            </div>
            <button
              onClick={() => setShowRegister(true)}
              className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-4 py-3 rounded-xl font-medium transition-colors text-sm whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              <span className="hidden sm:inline">Register Walk-in</span>
              <span className="sm:hidden">New</span>
            </button>
          </div>

          {/* Client List */}
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="w-8 h-8 border-3 border-teal-200 border-t-teal-600 rounded-full animate-spin" />
            </div>
          ) : filteredClients.length > 0 ? (
            <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
              {filteredClients.map((client) => (
                <button
                  key={client.id}
                  onClick={() => onSelectClient(client)}
                  className="w-full flex items-center gap-4 p-4 rounded-xl border border-slate-200 hover:border-teal-300 hover:bg-teal-50/50 transition-all text-left group"
                >
                  <div className={`w-11 h-11 rounded-full flex items-center justify-center text-white font-bold text-sm flex-shrink-0 ${
                    client.gender === 'Female' ? 'bg-pink-500' : client.gender === 'Male' ? 'bg-blue-500' : 'bg-slate-500'
                  }`}>
                    {client.full_name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-slate-900 group-hover:text-teal-700 transition-colors truncate">
                      {client.full_name}
                    </p>
                    <div className="flex items-center gap-3 text-xs text-slate-500 mt-0.5">
                      {client.phone && (
                        <span className="flex items-center gap-1">
                          <Phone className="w-3 h-3" /> {client.phone}
                        </span>
                      )}
                      {client.email && (
                        <span className="flex items-center gap-1 truncate">
                          <Mail className="w-3 h-3" /> {client.email}
                        </span>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-teal-500 flex-shrink-0 transition-colors" />
                </button>
              ))}
            </div>
          ) : (
            <div className="text-center py-12 bg-slate-50 rounded-xl border border-slate-200">
              <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-500 font-medium">
                {searchQuery ? 'No clients match your search' : 'No clients registered yet'}
              </p>
              <p className="text-sm text-slate-400 mt-1">
                {searchQuery ? 'Try a different search or register a new walk-in client' : 'Register a walk-in client to begin'}
              </p>
              <button
                onClick={() => setShowRegister(true)}
                className="mt-4 flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-5 py-2.5 rounded-xl font-medium transition-colors text-sm mx-auto"
              >
                <UserPlus className="w-4 h-4" />
                Register Walk-in Client
              </button>
            </div>
          )}
        </>
      ) : (
        /* Quick Registration Form */
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-teal-600" />
              <h4 className="text-lg font-bold text-slate-900">Quick Client Registration</h4>
            </div>
            <button onClick={() => setShowRegister(false)} className="text-slate-400 hover:text-slate-600">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="bg-blue-50 rounded-xl p-3 border border-blue-200 mb-4">
            <p className="text-sm text-blue-700">
              Register a walk-in client for staff-assisted hearing test. Only name is required — other details can be added later.
            </p>
          </div>

          <form onSubmit={handleRegister} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-slate-700 mb-1">Full Name *</label>
                <input
                  value={formData.full_name}
                  onChange={(e) => setFormData(p => ({ ...p, full_name: e.target.value }))}
                  placeholder="Enter client's full name"
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
                  required
                  autoFocus
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Phone</label>
                <input
                  value={formData.phone}
                  onChange={(e) => setFormData(p => ({ ...p, phone: e.target.value }))}
                  placeholder="+260..."
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData(p => ({ ...p, email: e.target.value }))}
                  placeholder="email@example.com"
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Gender</label>
                <select
                  value={formData.gender}
                  onChange={(e) => setFormData(p => ({ ...p, gender: e.target.value }))}
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
                >
                  <option value="">Select...</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Date of Birth</label>
                <input
                  type="date"
                  value={formData.date_of_birth}
                  onChange={(e) => setFormData(p => ({ ...p, date_of_birth: e.target.value }))}
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
                />
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="submit"
                disabled={registering}
                className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-6 py-3 rounded-xl font-semibold transition-colors disabled:opacity-50"
              >
                {registering ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <CheckCircle2 className="w-5 h-5" />
                )}
                Register & Start Test
              </button>
              <button
                type="button"
                onClick={() => setShowRegister(false)}
                className="px-5 py-3 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default ClientSelector;
