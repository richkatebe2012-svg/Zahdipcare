import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAppContext } from '@/contexts/AppContext';
import type { Client, AttendanceRecord, WeeklyTask } from '@/types';
import SignDocumentModal from '@/components/signatures/SignDocumentModal';
import SignatureBadge from '@/components/signatures/SignatureBadge';
import {
  BarChart3, Users, Clock, ClipboardList, TrendingUp,
  Download, Filter, Calendar, PenTool, FileText
} from 'lucide-react';

const ReportsView: React.FC = () => {
  const { allUsers, currentUser } = useAppContext();
  const [clients, setClients] = useState<Client[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [tasks, setTasks] = useState<WeeklyTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [signingReport, setSigningReport] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    const [c, a, t] = await Promise.all([
      supabase.from('clients').select('*'),
      supabase.from('attendance').select('*'),
      supabase.from('weekly_tasks').select('*'),
    ]);
    if (c.data) setClients(c.data);
    if (a.data) setAttendance(a.data);
    if (t.data) setTasks(t.data);
    setLoading(false);
  };

  const staffUsers = allUsers.filter(u => u.role !== 'client');
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter(t => t.status === 'completed').length;
  const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const onTimeCount = attendance.filter(a => a.status === 'on_time').length;
  const lateCount = attendance.filter(a => a.status === 'late').length;
  const absentCount = attendance.filter(a => a.status === 'absent').length;
  const totalAttendance = attendance.length;
  const attendanceRate = totalAttendance > 0 ? Math.round((onTimeCount / totalAttendance) * 100) : 0;

  const milestoneStats = [
    { stage: 'Registration', count: clients.filter(c => c.milestone === 'registration').length, color: 'bg-blue-500' },
    { stage: 'Screening', count: clients.filter(c => c.milestone === 'screening').length, color: 'bg-cyan-500' },
    { stage: 'Treatment', count: clients.filter(c => c.milestone === 'treatment').length, color: 'bg-teal-500' },
    { stage: 'Testing', count: clients.filter(c => c.milestone === 'testing').length, color: 'bg-emerald-500' },
    { stage: 'Fitting', count: clients.filter(c => c.milestone === 'fitting').length, color: 'bg-green-500' },
    { stage: 'Follow-up', count: clients.filter(c => c.milestone === 'follow_up').length, color: 'bg-amber-500' },
    { stage: 'Sign Language', count: clients.filter(c => c.milestone === 'sign_language').length, color: 'bg-purple-500' },
    { stage: 'Closed', count: clients.filter(c => c.milestone === 'closed').length, color: 'bg-slate-500' },
  ];

  // Generate a deterministic report ID based on current month
  const reportId = `report-${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-48">
        <div className="w-8 h-8 border-3 border-teal-200 border-t-teal-600 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Reports & Analytics</h2>
          <p className="text-slate-500 text-sm">Staff performance and client statistics</p>
        </div>
        <div className="flex items-center gap-2">
          <SignatureBadge documentType="report" documentId={reportId} showDetails />
          {(currentUser?.role === 'super_admin' || currentUser?.role === 'cfo') && (
            <button
              onClick={() => setSigningReport(reportId)}
              className="flex items-center gap-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white px-4 py-2.5 rounded-xl font-medium text-sm transition-all shadow-lg shadow-indigo-200"
            >
              <PenTool className="w-4 h-4" /> Sign Report
            </button>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <SummaryCard title="Total Clients" value={clients.length} icon={<Users className="w-6 h-6" />} color="teal" />
        <SummaryCard title="Attendance Rate" value={`${attendanceRate}%`} icon={<Clock className="w-6 h-6" />} color="blue" />
        <SummaryCard title="Task Completion" value={`${completionRate}%`} icon={<ClipboardList className="w-6 h-6" />} color="emerald" />
        <SummaryCard title="Vulnerable Clients" value={clients.filter(c => c.is_vulnerable).length} icon={<TrendingUp className="w-6 h-6" />} color="amber" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Attendance Breakdown */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h3 className="text-lg font-bold text-slate-900 mb-4">Attendance Breakdown</h3>
          <div className="space-y-4">
            <BarItem label="On Time" value={onTimeCount} total={totalAttendance} color="bg-green-500" />
            <BarItem label="Late" value={lateCount} total={totalAttendance} color="bg-amber-500" />
            <BarItem label="Absent" value={absentCount} total={totalAttendance} color="bg-red-500" />
          </div>
          <div className="mt-6 pt-4 border-t border-slate-100">
            <h4 className="text-sm font-semibold text-slate-700 mb-3">Staff Attendance Summary</h4>
            <div className="space-y-2">
              {staffUsers.filter(u => u.role !== 'super_admin' && u.role !== 'cfo').map((user) => {
                const userAttendance = attendance.filter(a => a.user_id === user.id);
                const userOnTime = userAttendance.filter(a => a.status === 'on_time').length;
                const rate = userAttendance.length > 0 ? Math.round((userOnTime / userAttendance.length) * 100) : 0;
                return (
                  <div key={user.id} className="flex items-center justify-between py-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full overflow-hidden bg-teal-100">
                        {user.avatar_url ? (
                          <img src={user.avatar_url} alt={user.full_name} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-teal-600 font-bold text-xs">
                            {user.full_name.charAt(0)}
                          </div>
                        )}
                      </div>
                      <span className="text-sm font-medium text-slate-900">{user.full_name}</span>
                    </div>
                    <span className={`text-sm font-bold ${rate >= 80 ? 'text-green-600' : rate >= 50 ? 'text-amber-600' : 'text-red-600'}`}>
                      {rate}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Client Milestone Distribution */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h3 className="text-lg font-bold text-slate-900 mb-4">Client Milestone Distribution</h3>
          <div className="space-y-3">
            {milestoneStats.map((m) => (
              <BarItem key={m.stage} label={m.stage} value={m.count} total={clients.length} color={m.color} />
            ))}
          </div>
          <div className="mt-6 pt-4 border-t border-slate-100">
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-amber-50 rounded-xl p-3 border border-amber-200">
                <p className="text-2xl font-bold text-amber-700">{clients.filter(c => c.is_vulnerable).length}</p>
                <p className="text-xs text-amber-600">Vulnerable Clients</p>
              </div>
              <div className="bg-green-50 rounded-xl p-3 border border-green-200">
                <p className="text-2xl font-bold text-green-700">{clients.filter(c => c.fee_exempt).length}</p>
                <p className="text-xs text-green-600">Fee Exempt</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Task Performance */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <h3 className="text-lg font-bold text-slate-900 mb-4">Task Performance by Staff</h3>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-slate-50">
                <th className="text-left text-xs font-semibold text-slate-500 uppercase px-4 py-3">Staff</th>
                <th className="text-center text-xs font-semibold text-slate-500 uppercase px-4 py-3">Total</th>
                <th className="text-center text-xs font-semibold text-slate-500 uppercase px-4 py-3">Completed</th>
                <th className="text-center text-xs font-semibold text-slate-500 uppercase px-4 py-3">In Progress</th>
                <th className="text-center text-xs font-semibold text-slate-500 uppercase px-4 py-3">Pending</th>
                <th className="text-center text-xs font-semibold text-slate-500 uppercase px-4 py-3">Rate</th>
              </tr>
            </thead>
            <tbody>
              {staffUsers.filter(u => u.role !== 'super_admin' && u.role !== 'cfo').map((user) => {
                const userTasks = tasks.filter(t => t.assigned_to === user.id);
                const completed = userTasks.filter(t => t.status === 'completed').length;
                const inProgress = userTasks.filter(t => t.status === 'in_progress').length;
                const pending = userTasks.filter(t => t.status === 'pending').length;
                const rate = userTasks.length > 0 ? Math.round((completed / userTasks.length) * 100) : 0;
                return (
                  <tr key={user.id} className="border-t border-slate-50">
                    <td className="px-4 py-3 text-sm font-medium text-slate-900">{user.full_name}</td>
                    <td className="px-4 py-3 text-sm text-center text-slate-600">{userTasks.length}</td>
                    <td className="px-4 py-3 text-sm text-center text-green-600 font-medium">{completed}</td>
                    <td className="px-4 py-3 text-sm text-center text-blue-600 font-medium">{inProgress}</td>
                    <td className="px-4 py-3 text-sm text-center text-amber-600 font-medium">{pending}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                        rate >= 80 ? 'bg-green-100 text-green-700' :
                        rate >= 50 ? 'bg-amber-100 text-amber-700' :
                        'bg-red-100 text-red-700'
                      }`}>{rate}%</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Sign Report Modal */}
      {signingReport && (
        <SignDocumentModal
          isOpen={!!signingReport}
          onClose={() => setSigningReport(null)}
          onSigned={() => setSigningReport(null)}
          documentType="report"
          documentId={signingReport}
          documentTitle={`Monthly Report - ${new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}`}
          documentDescription={`Performance report: ${clients.length} clients, ${attendanceRate}% attendance rate, ${completionRate}% task completion`}
        />
      )}
    </div>
  );
};

const SummaryCard: React.FC<{ title: string; value: string | number; icon: React.ReactNode; color: string }> = ({ title, value, icon, color }) => {
  const colorMap: Record<string, string> = {
    teal: 'bg-teal-50 text-teal-600',
    blue: 'bg-blue-50 text-blue-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
  };
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
      <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${colorMap[color]} mb-3`}>{icon}</div>
      <p className="text-2xl font-bold text-slate-900">{value}</p>
      <p className="text-sm text-slate-500">{title}</p>
    </div>
  );
};

const BarItem: React.FC<{ label: string; value: number; total: number; color: string }> = ({ label, value, total, color }) => {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-sm text-slate-600">{label}</span>
        <span className="text-sm font-bold text-slate-900">{value} ({pct}%)</span>
      </div>
      <div className="w-full bg-slate-100 rounded-full h-2.5">
        <div className={`${color} h-2.5 rounded-full transition-all duration-700`} style={{ width: `${Math.max(pct, 2)}%` }} />
      </div>
    </div>
  );
};

export default ReportsView;
