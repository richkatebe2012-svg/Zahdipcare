import React, { useEffect, useState } from 'react';
import { useAppContext } from '@/contexts/AppContext';
import { supabase } from '@/lib/supabase';
import type { AttendanceRecord, DailyReport, WeeklyTask, User } from '@/types';
import { toast } from '@/components/ui/use-toast';
import {
  Clock, FileText, ClipboardList, Plus, CheckCircle2, XCircle,
  AlertCircle, MessageSquare, Send, Filter, ChevronDown, Play,
  Square, CalendarOff, Search
} from 'lucide-react';

type StaffTab = 'attendance' | 'reports' | 'tasks';

const StaffView: React.FC = () => {
  const { currentUser, allUsers } = useAppContext();
  const [activeTab, setActiveTab] = useState<StaffTab>('attendance');
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [reports, setReports] = useState<DailyReport[]>([]);
  const [tasks, setTasks] = useState<WeeklyTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  const isAdmin = currentUser?.role === 'super_admin' || currentUser?.role === 'cfo';
  const staffUsers = allUsers.filter(u => u.role !== 'client');

  useEffect(() => {
    loadData();
  }, [activeTab]);

  const loadData = async () => {
    setLoading(true);
    if (activeTab === 'attendance') {
      const { data } = await supabase.from('attendance').select('*, users(*)').order('date', { ascending: false }).limit(50);
      if (data) setAttendance(data);
    } else if (activeTab === 'reports') {
      const { data } = await supabase.from('daily_reports').select('*, users(*)').order('date', { ascending: false }).limit(50);
      if (data) setReports(data);
    } else {
      const { data } = await supabase.from('weekly_tasks').select('*').order('created_at', { ascending: false });
      if (data) setTasks(data);
    }
    setLoading(false);
  };

  const tabs = [
    { id: 'attendance' as StaffTab, label: 'Attendance', icon: <Clock className="w-4 h-4" /> },
    { id: 'reports' as StaffTab, label: 'Daily Reports', icon: <FileText className="w-4 h-4" /> },
    { id: 'tasks' as StaffTab, label: 'Weekly Tasks', icon: <ClipboardList className="w-4 h-4" /> },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Staff Management</h2>
          <p className="text-slate-500 text-sm">Manage attendance, reports, and tasks</p>
        </div>
        {((activeTab === 'tasks' && isAdmin) || (activeTab === 'reports' && !isAdmin)) && (
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-4 py-2.5 rounded-xl font-medium transition-colors"
          >
            <Plus className="w-4 h-4" />
            {activeTab === 'tasks' ? 'Assign Task' : 'Submit Report'}
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => { setActiveTab(tab.id); setShowForm(false); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === tab.id
                ? 'bg-white text-teal-700 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="w-8 h-8 border-3 border-teal-200 border-t-teal-600 rounded-full animate-spin" />
        </div>
      ) : (
        <>
          {activeTab === 'attendance' && (
            <AttendanceSection
              attendance={attendance}
              staffUsers={staffUsers}
              isAdmin={isAdmin}
              currentUser={currentUser}
              onRefresh={loadData}
            />
          )}
          {activeTab === 'reports' && (
            <ReportsSection
              reports={reports}
              isAdmin={isAdmin}
              currentUser={currentUser}
              showForm={showForm}
              setShowForm={setShowForm}
              onRefresh={loadData}
            />
          )}
          {activeTab === 'tasks' && (
            <TasksSection
              tasks={tasks}
              staffUsers={staffUsers}
              isAdmin={isAdmin}
              currentUser={currentUser}
              showForm={showForm}
              setShowForm={setShowForm}
              onRefresh={loadData}
            />
          )}
        </>
      )}
    </div>
  );
};

// Attendance Section
const AttendanceSection: React.FC<{
  attendance: AttendanceRecord[];
  staffUsers: User[];
  isAdmin: boolean;
  currentUser: User | null;
  onRefresh: () => void;
}> = ({ attendance, staffUsers, isAdmin, currentUser, onRefresh }) => {
  const [reportedForDuty, setReportedForDuty] = useState(false);

  const handleReportForDuty = async () => {
    if (!currentUser) return;
    const now = new Date();
    const isLate = now.getHours() >= 9;
    await supabase.from('attendance').insert({
      user_id: currentUser.id,
      date: now.toISOString().split('T')[0],
      time_in: now.toISOString(),
      status: isLate ? 'late' : 'on_time',
    });
    setReportedForDuty(true);
    toast({ title: 'Checked In', description: `Reported for duty at ${now.toLocaleTimeString()}` });
    onRefresh();
  };

  const handleEndDay = async () => {
    if (!currentUser) return;
    const today = new Date().toISOString().split('T')[0];
    const { data } = await supabase
      .from('attendance')
      .select('*')
      .eq('user_id', currentUser.id)
      .eq('date', today)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();
    if (data) {
      const timeIn = new Date(data.time_in);
      const now = new Date();
      const hours = ((now.getTime() - timeIn.getTime()) / 3600000).toFixed(2);
      await supabase.from('attendance').update({
        time_out: now.toISOString(),
        hours_worked: parseFloat(hours),
      }).eq('id', data.id);
      toast({ title: 'Checked Out', description: `Worked ${hours} hours today` });
    }
    setReportedForDuty(false);
    onRefresh();
  };

  const handleRequestDayOff = async () => {
    if (!currentUser) return;
    const reason = prompt('Reason for day off:');
    if (!reason) return;
    await supabase.from('attendance').insert({
      user_id: currentUser.id,
      date: new Date().toISOString().split('T')[0],
      status: 'day_off',
      day_off_reason: reason,
    });
    toast({ title: 'Day Off Requested', description: 'Your request has been submitted.' });
    onRefresh();
  };

  const getUserName = (userId: string) => {
    const user = staffUsers.find(u => u.id === userId);
    return user?.full_name || 'Unknown';
  };

  return (
    <div className="space-y-4">
      {/* Staff Action Buttons */}
      {!isAdmin && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">My Attendance</h3>
          <div className="flex flex-wrap gap-3">
            {!reportedForDuty ? (
              <button
                onClick={handleReportForDuty}
                className="flex items-center gap-2 bg-green-500 hover:bg-green-600 text-white px-6 py-3 rounded-xl font-semibold transition-colors"
              >
                <Play className="w-5 h-5" />
                Report for Duty
              </button>
            ) : (
              <button
                onClick={handleEndDay}
                className="flex items-center gap-2 bg-red-500 hover:bg-red-600 text-white px-6 py-3 rounded-xl font-semibold transition-colors"
              >
                <Square className="w-5 h-5" />
                End of Day
              </button>
            )}
            <button
              onClick={handleRequestDayOff}
              className="flex items-center gap-2 bg-amber-500 hover:bg-amber-600 text-white px-6 py-3 rounded-xl font-semibold transition-colors"
            >
              <CalendarOff className="w-5 h-5" />
              Request Day Off
            </button>
          </div>
        </div>
      )}

      {/* Attendance Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100">
          <h3 className="font-semibold text-slate-900">Attendance Records</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-slate-50">
                <th className="text-left text-xs font-semibold text-slate-500 uppercase px-4 py-3">Staff</th>
                <th className="text-left text-xs font-semibold text-slate-500 uppercase px-4 py-3">Date</th>
                <th className="text-left text-xs font-semibold text-slate-500 uppercase px-4 py-3">Time In</th>
                <th className="text-left text-xs font-semibold text-slate-500 uppercase px-4 py-3">Time Out</th>
                <th className="text-left text-xs font-semibold text-slate-500 uppercase px-4 py-3">Hours</th>
                <th className="text-left text-xs font-semibold text-slate-500 uppercase px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {attendance.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-8 text-slate-400">No attendance records found</td></tr>
              ) : (
                attendance.map((record) => (
                  <tr key={record.id} className="border-t border-slate-50 hover:bg-slate-50/50">
                    <td className="px-4 py-3 text-sm font-medium text-slate-900">{getUserName(record.user_id)}</td>
                    <td className="px-4 py-3 text-sm text-slate-600">{new Date(record.date).toLocaleDateString()}</td>
                    <td className="px-4 py-3 text-sm text-slate-600">
                      {record.time_in ? new Date(record.time_in).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-'}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-600">
                      {record.time_out ? new Date(record.time_out).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-'}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-600">{record.hours_worked ? `${record.hours_worked}h` : '-'}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={record.status} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// Reports Section
const ReportsSection: React.FC<{
  reports: DailyReport[];
  isAdmin: boolean;
  currentUser: User | null;
  showForm: boolean;
  setShowForm: (v: boolean) => void;
  onRefresh: () => void;
}> = ({ reports, isAdmin, currentUser, showForm, setShowForm, onRefresh }) => {
  const { allUsers } = useAppContext();
  const [formData, setFormData] = useState({ tasks_completed: '', challenges: '', notes: '' });

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !formData.tasks_completed) return;
    await supabase.from('daily_reports').insert({
      user_id: currentUser.id,
      tasks_completed: formData.tasks_completed,
      challenges: formData.challenges,
      notes: formData.notes,
    });
    toast({ title: 'Report Submitted', description: 'Your daily report has been sent to the CEO.' });
    setFormData({ tasks_completed: '', challenges: '', notes: '' });
    setShowForm(false);
    onRefresh();
  };

  const handleApprove = async (id: string) => {
    await supabase.from('daily_reports').update({ status: 'approved' }).eq('id', id);
    toast({ title: 'Report Approved' });
    onRefresh();
  };

  const handleComment = async (id: string) => {
    const comment = prompt('Enter your comment:');
    if (!comment) return;
    await supabase.from('daily_reports').update({ status: 'commented', ceo_comment: comment }).eq('id', id);
    toast({ title: 'Comment Added' });
    onRefresh();
  };

  const getUserName = (userId: string) => allUsers.find(u => u.id === userId)?.full_name || 'Unknown';

  return (
    <div className="space-y-4">
      {showForm && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">Submit Daily Report</h3>
          <form onSubmit={handleSubmitReport} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Tasks Completed *</label>
              <textarea
                value={formData.tasks_completed}
                onChange={(e) => setFormData(p => ({ ...p, tasks_completed: e.target.value }))}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none min-h-[100px]"
                placeholder="Describe tasks completed today..."
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Challenges</label>
              <textarea
                value={formData.challenges}
                onChange={(e) => setFormData(p => ({ ...p, challenges: e.target.value }))}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none min-h-[80px]"
                placeholder="Any challenges faced..."
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Notes</label>
              <textarea
                value={formData.notes}
                onChange={(e) => setFormData(p => ({ ...p, notes: e.target.value }))}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none min-h-[60px]"
                placeholder="Additional notes..."
              />
            </div>
            <div className="flex gap-3">
              <button type="submit" className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-5 py-2.5 rounded-xl font-medium transition-colors">
                <Send className="w-4 h-4" />
                Submit Report
              </button>
              <button type="button" onClick={() => setShowForm(false)} className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium transition-colors">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="space-y-3">
        {reports.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
            <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500">No reports submitted yet</p>
          </div>
        ) : (
          reports.map((report) => (
            <div key={report.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <p className="font-semibold text-slate-900">{getUserName(report.user_id)}</p>
                  <p className="text-xs text-slate-500">{new Date(report.date).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</p>
                </div>
                <span className={`text-xs font-medium px-3 py-1 rounded-full ${
                  report.status === 'approved' ? 'bg-green-100 text-green-700' :
                  report.status === 'commented' ? 'bg-blue-100 text-blue-700' :
                  'bg-amber-100 text-amber-700'
                }`}>
                  {report.status}
                </span>
              </div>
              <div className="space-y-2 text-sm">
                <div>
                  <span className="font-medium text-slate-700">Tasks: </span>
                  <span className="text-slate-600">{report.tasks_completed}</span>
                </div>
                {report.challenges && (
                  <div>
                    <span className="font-medium text-slate-700">Challenges: </span>
                    <span className="text-slate-600">{report.challenges}</span>
                  </div>
                )}
                {report.ceo_comment && (
                  <div className="mt-2 p-3 bg-blue-50 rounded-lg border border-blue-100">
                    <span className="font-medium text-blue-700">CEO Comment: </span>
                    <span className="text-blue-600">{report.ceo_comment}</span>
                  </div>
                )}
              </div>
              {isAdmin && report.status === 'submitted' && (
                <div className="flex gap-2 mt-3 pt-3 border-t border-slate-100">
                  <button onClick={() => handleApprove(report.id)} className="flex items-center gap-1 text-sm text-green-600 hover:bg-green-50 px-3 py-1.5 rounded-lg transition-colors">
                    <CheckCircle2 className="w-4 h-4" /> Approve
                  </button>
                  <button onClick={() => handleComment(report.id)} className="flex items-center gap-1 text-sm text-blue-600 hover:bg-blue-50 px-3 py-1.5 rounded-lg transition-colors">
                    <MessageSquare className="w-4 h-4" /> Comment
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

// Tasks Section
const TasksSection: React.FC<{
  tasks: WeeklyTask[];
  staffUsers: User[];
  isAdmin: boolean;
  currentUser: User | null;
  showForm: boolean;
  setShowForm: (v: boolean) => void;
  onRefresh: () => void;
}> = ({ tasks, staffUsers, isAdmin, currentUser, showForm, setShowForm, onRefresh }) => {
  const [formData, setFormData] = useState({
    title: '', description: '', assigned_to: '', start_date: '', end_date: '', priority: 'medium'
  });

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !formData.title || !formData.assigned_to) return;
    await supabase.from('weekly_tasks').insert({
      ...formData,
      assigned_by: currentUser.id,
    });
    toast({ title: 'Task Assigned', description: `Task "${formData.title}" has been assigned.` });
    setFormData({ title: '', description: '', assigned_to: '', start_date: '', end_date: '', priority: 'medium' });
    setShowForm(false);
    onRefresh();
  };

  const handleUpdateStatus = async (taskId: string, newStatus: string) => {
    await supabase.from('weekly_tasks').update({ status: newStatus }).eq('id', taskId);
    toast({ title: 'Task Updated' });
    onRefresh();
  };

  const getUserName = (userId: string) => staffUsers.find(u => u.id === userId)?.full_name || 'Unknown';

  const displayTasks = isAdmin ? tasks : tasks.filter(t => t.assigned_to === currentUser?.id);

  return (
    <div className="space-y-4">
      {showForm && isAdmin && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">Assign New Task</h3>
          <form onSubmit={handleCreateTask} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Task Title *</label>
                <input
                  value={formData.title}
                  onChange={(e) => setFormData(p => ({ ...p, title: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Assign To *</label>
                <select
                  value={formData.assigned_to}
                  onChange={(e) => setFormData(p => ({ ...p, assigned_to: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
                  required
                >
                  <option value="">Select staff...</option>
                  {staffUsers.filter(u => u.role !== 'super_admin' && u.role !== 'cfo').map(u => (
                    <option key={u.id} value={u.id}>{u.full_name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Start Date</label>
                <input type="date" value={formData.start_date} onChange={(e) => setFormData(p => ({ ...p, start_date: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">End Date</label>
                <input type="date" value={formData.end_date} onChange={(e) => setFormData(p => ({ ...p, end_date: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Priority</label>
                <select value={formData.priority} onChange={(e) => setFormData(p => ({ ...p, priority: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none">
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
              <textarea value={formData.description} onChange={(e) => setFormData(p => ({ ...p, description: e.target.value }))}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none min-h-[80px]" />
            </div>
            <div className="flex gap-3">
              <button type="submit" className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-5 py-2.5 rounded-xl font-medium transition-colors">
                <Plus className="w-4 h-4" /> Assign Task
              </button>
              <button type="button" onClick={() => setShowForm(false)} className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium transition-colors">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Kanban-style columns */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {(['pending', 'in_progress', 'completed'] as const).map((status) => {
          const statusTasks = displayTasks.filter(t => t.status === status);
          const colors = {
            pending: { bg: 'bg-amber-50', border: 'border-amber-200', dot: 'bg-amber-500', label: 'Pending' },
            in_progress: { bg: 'bg-blue-50', border: 'border-blue-200', dot: 'bg-blue-500', label: 'In Progress' },
            completed: { bg: 'bg-green-50', border: 'border-green-200', dot: 'bg-green-500', label: 'Completed' },
          };
          const c = colors[status];
          return (
            <div key={status} className={`${c.bg} rounded-2xl border ${c.border} p-4`}>
              <div className="flex items-center gap-2 mb-4">
                <div className={`w-3 h-3 rounded-full ${c.dot}`} />
                <h4 className="font-semibold text-slate-900">{c.label}</h4>
                <span className="text-xs bg-white/80 px-2 py-0.5 rounded-full text-slate-500 font-medium">{statusTasks.length}</span>
              </div>
              <div className="space-y-3">
                {statusTasks.map((task) => (
                  <div key={task.id} className="bg-white rounded-xl p-4 shadow-sm border border-white">
                    <div className="flex items-start justify-between mb-2">
                      <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                        task.priority === 'urgent' ? 'bg-red-100 text-red-700' :
                        task.priority === 'high' ? 'bg-amber-100 text-amber-700' :
                        task.priority === 'medium' ? 'bg-blue-100 text-blue-700' :
                        'bg-slate-100 text-slate-600'
                      }`}>
                        {task.priority}
                      </span>
                    </div>
                    <h5 className="text-sm font-semibold text-slate-900 mb-1">{task.title}</h5>
                    {task.description && <p className="text-xs text-slate-500 mb-2 line-clamp-2">{task.description}</p>}
                    <p className="text-xs text-slate-400 mb-3">Assigned to: {getUserName(task.assigned_to)}</p>
                    {task.end_date && <p className="text-xs text-slate-400 mb-3">Due: {new Date(task.end_date).toLocaleDateString()}</p>}
                    {status !== 'completed' && (
                      <div className="flex gap-1">
                        {status === 'pending' && (
                          <button onClick={() => handleUpdateStatus(task.id, 'in_progress')}
                            className="text-xs bg-blue-50 text-blue-600 hover:bg-blue-100 px-3 py-1 rounded-lg transition-colors font-medium">
                            Start
                          </button>
                        )}
                        {status === 'in_progress' && (
                          <button onClick={() => handleUpdateStatus(task.id, 'completed')}
                            className="text-xs bg-green-50 text-green-600 hover:bg-green-100 px-3 py-1 rounded-lg transition-colors font-medium">
                            Complete
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
                {statusTasks.length === 0 && (
                  <p className="text-xs text-slate-400 text-center py-4">No tasks</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// Status Badge
const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const styles: Record<string, string> = {
    on_time: 'bg-green-100 text-green-700',
    late: 'bg-amber-100 text-amber-700',
    absent: 'bg-red-100 text-red-700',
    day_off: 'bg-slate-100 text-slate-600',
  };
  return (
    <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${styles[status] || 'bg-slate-100 text-slate-600'}`}>
      {status.replace('_', ' ')}
    </span>
  );
};

export default StaffView;
