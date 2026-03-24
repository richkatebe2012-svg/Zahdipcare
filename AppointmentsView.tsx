import React, { useEffect, useState } from 'react';
import { useAppContext } from '@/contexts/AppContext';
import { supabase } from '@/lib/supabase';
import type { Appointment, Client } from '@/types';
import { toast } from '@/components/ui/use-toast';
import {
  Calendar, Plus, Clock, User, X, CheckCircle2, XCircle,
  ChevronLeft, ChevronRight, AlertCircle
} from 'lucide-react';

const AppointmentsView: React.FC = () => {
  const { currentUser, allUsers } = useAppContext();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');

  const [formData, setFormData] = useState({
    client_id: '', staff_id: '', date: new Date().toISOString().split('T')[0],
    time: '09:00', type: 'Consultation', notes: ''
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    const [apptRes, clientRes] = await Promise.all([
      supabase.from('appointments').select('*, clients(*), users(*)').order('date', { ascending: true }),
      supabase.from('clients').select('*').order('full_name'),
    ]);
    if (apptRes.data) setAppointments(apptRes.data);
    if (clientRes.data) setClients(clientRes.data);
    setLoading(false);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.client_id || !formData.date) return;
    await supabase.from('appointments').insert({
      ...formData,
      staff_id: formData.staff_id || currentUser?.id,
    });
    toast({ title: 'Appointment Created', description: `Scheduled for ${new Date(formData.date).toLocaleDateString()}` });
    setShowForm(false);
    setFormData({ client_id: '', staff_id: '', date: new Date().toISOString().split('T')[0], time: '09:00', type: 'Consultation', notes: '' });
    loadData();
  };

  const handleUpdateStatus = async (id: string, status: string) => {
    await supabase.from('appointments').update({ status }).eq('id', id);
    toast({ title: 'Appointment Updated' });
    loadData();
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'scheduled': return 'bg-blue-100 text-blue-700';
      case 'completed': return 'bg-green-100 text-green-700';
      case 'cancelled': return 'bg-red-100 text-red-700';
      case 'no_show': return 'bg-amber-100 text-amber-700';
      default: return 'bg-slate-100 text-slate-600';
    }
  };

  // Calendar helpers
  const currentMonth = new Date(selectedDate);
  const daysInMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0).getDate();
  const firstDay = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1).getDay();
  const calendarDays = Array.from({ length: 42 }, (_, i) => {
    const day = i - firstDay + 1;
    if (day < 1 || day > daysInMonth) return null;
    return day;
  });

  const getAppointmentsForDay = (day: number) => {
    const dateStr = `${currentMonth.getFullYear()}-${String(currentMonth.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return appointments.filter(a => a.date === dateStr);
  };

  const staffMembers = allUsers.filter(u => u.role !== 'client');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Appointments</h2>
          <p className="text-slate-500 text-sm">{appointments.filter(a => a.status === 'scheduled').length} upcoming appointments</p>
        </div>
        <div className="flex gap-3">
          <div className="flex gap-1 bg-slate-100 p-1 rounded-xl">
            <button onClick={() => setViewMode('list')} className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${viewMode === 'list' ? 'bg-white shadow-sm text-teal-700' : 'text-slate-500'}`}>List</button>
            <button onClick={() => setViewMode('calendar')} className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${viewMode === 'calendar' ? 'bg-white shadow-sm text-teal-700' : 'text-slate-500'}`}>Calendar</button>
          </div>
          <button onClick={() => setShowForm(true)} className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-4 py-2.5 rounded-xl font-medium transition-colors">
            <Plus className="w-4 h-4" /> New Appointment
          </button>
        </div>
      </div>

      {/* Create Form */}
      {showForm && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-slate-900">Schedule Appointment</h3>
            <button onClick={() => setShowForm(false)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
          </div>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Client *</label>
                <select value={formData.client_id} onChange={(e) => setFormData(p => ({ ...p, client_id: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none" required>
                  <option value="">Select client...</option>
                  {clients.map(c => <option key={c.id} value={c.id}>{c.full_name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Staff Member</label>
                <select value={formData.staff_id} onChange={(e) => setFormData(p => ({ ...p, staff_id: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none">
                  <option value="">Assign to me</option>
                  {staffMembers.map(s => <option key={s.id} value={s.id}>{s.full_name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Type</label>
                <select value={formData.type} onChange={(e) => setFormData(p => ({ ...p, type: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none">
                  {['Consultation', 'Screening', 'Testing', 'Fitting', 'Follow-up', 'Sign Language Session'].map(t => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Date *</label>
                <input type="date" value={formData.date} onChange={(e) => setFormData(p => ({ ...p, date: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none" required />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Time *</label>
                <input type="time" value={formData.time} onChange={(e) => setFormData(p => ({ ...p, time: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none" required />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Notes</label>
              <textarea value={formData.notes} onChange={(e) => setFormData(p => ({ ...p, notes: e.target.value }))}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none min-h-[60px]" />
            </div>
            <div className="flex gap-3">
              <button type="submit" className="bg-teal-600 hover:bg-teal-700 text-white px-5 py-2.5 rounded-xl font-medium transition-colors">Schedule</button>
              <button type="button" onClick={() => setShowForm(false)} className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium transition-colors">Cancel</button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="w-8 h-8 border-3 border-teal-200 border-t-teal-600 rounded-full animate-spin" />
        </div>
      ) : viewMode === 'list' ? (
        /* List View */
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-slate-50">
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase px-4 py-3">Client</th>
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase px-4 py-3">Date & Time</th>
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase px-4 py-3">Type</th>
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase px-4 py-3">Staff</th>
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase px-4 py-3">Status</th>
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {appointments.length === 0 ? (
                  <tr><td colSpan={6} className="text-center py-8 text-slate-400">No appointments scheduled</td></tr>
                ) : (
                  appointments.map((appt) => (
                    <tr key={appt.id} className="border-t border-slate-50 hover:bg-slate-50/50">
                      <td className="px-4 py-3 text-sm font-medium text-slate-900">{appt.clients?.full_name || '-'}</td>
                      <td className="px-4 py-3 text-sm text-slate-600">
                        {new Date(appt.date).toLocaleDateString()} at {appt.time}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-600">{appt.type || '-'}</td>
                      <td className="px-4 py-3 text-sm text-slate-600">{appt.users?.full_name || '-'}</td>
                      <td className="px-4 py-3">
                        <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${getStatusColor(appt.status)}`}>
                          {appt.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {appt.status === 'scheduled' && (
                          <div className="flex gap-1">
                            <button onClick={() => handleUpdateStatus(appt.id, 'completed')}
                              className="text-green-600 hover:bg-green-50 p-1.5 rounded-lg transition-colors" title="Complete">
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                            <button onClick={() => handleUpdateStatus(appt.id, 'cancelled')}
                              className="text-red-600 hover:bg-red-50 p-1.5 rounded-lg transition-colors" title="Cancel">
                              <XCircle className="w-4 h-4" />
                            </button>
                            <button onClick={() => handleUpdateStatus(appt.id, 'no_show')}
                              className="text-amber-600 hover:bg-amber-50 p-1.5 rounded-lg transition-colors" title="No Show">
                              <AlertCircle className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Calendar View */
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <button onClick={() => {
              const d = new Date(selectedDate);
              d.setMonth(d.getMonth() - 1);
              setSelectedDate(d.toISOString().split('T')[0]);
            }} className="p-2 hover:bg-slate-100 rounded-lg"><ChevronLeft className="w-5 h-5" /></button>
            <h3 className="text-lg font-bold text-slate-900">
              {currentMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            </h3>
            <button onClick={() => {
              const d = new Date(selectedDate);
              d.setMonth(d.getMonth() + 1);
              setSelectedDate(d.toISOString().split('T')[0]);
            }} className="p-2 hover:bg-slate-100 rounded-lg"><ChevronRight className="w-5 h-5" /></button>
          </div>
          <div className="grid grid-cols-7 gap-1">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
              <div key={d} className="text-center text-xs font-semibold text-slate-500 py-2">{d}</div>
            ))}
            {calendarDays.map((day, i) => {
              if (!day) return <div key={i} className="h-20" />;
              const dayAppts = getAppointmentsForDay(day);
              const isToday = new Date().getDate() === day && new Date().getMonth() === currentMonth.getMonth();
              return (
                <div key={i} className={`h-20 border border-slate-100 rounded-lg p-1 ${isToday ? 'bg-teal-50 border-teal-200' : 'hover:bg-slate-50'}`}>
                  <span className={`text-xs font-medium ${isToday ? 'text-teal-700' : 'text-slate-600'}`}>{day}</span>
                  <div className="space-y-0.5 mt-0.5">
                    {dayAppts.slice(0, 2).map((a) => (
                      <div key={a.id} className="text-[9px] bg-teal-100 text-teal-700 px-1 py-0.5 rounded truncate">
                        {a.time} {a.clients?.full_name?.split(' ')[0]}
                      </div>
                    ))}
                    {dayAppts.length > 2 && (
                      <div className="text-[9px] text-slate-400 px-1">+{dayAppts.length - 2} more</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default AppointmentsView;
