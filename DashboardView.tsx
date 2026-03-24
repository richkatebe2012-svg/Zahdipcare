import React, { useEffect, useState } from 'react';
import { useAppContext } from '@/contexts/AppContext';
import { supabase } from '@/lib/supabase';
import type { Client, AttendanceRecord, WeeklyTask, CashbookEntry, Audiogram, ActiveView } from '@/types';

import {
  Users, UserCheck, Calendar, DollarSign, TrendingUp, Clock,
  AlertTriangle, CheckCircle2, ArrowUpRight, ArrowDownRight,
  Activity, Ear, FileText, ClipboardList, Play, Square,
  Volume2, Headphones, ArrowRight, BarChart3, Smartphone, Monitor,
  ClipboardCheck, Package
} from 'lucide-react';




const DashboardView: React.FC = () => {
  const { currentUser, setActiveView, allUsers } = useAppContext();
  const [clients, setClients] = useState<Client[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [tasks, setTasks] = useState<WeeklyTask[]>([]);
  const [cashbook, setCashbook] = useState<CashbookEntry[]>([]);
  const [audiograms, setAudiograms] = useState<Audiogram[]>([]);
  const [loading, setLoading] = useState(true);
  const [reportedForDuty, setReportedForDuty] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    const [clientsRes, attendanceRes, tasksRes, cashbookRes, audiogramsRes] = await Promise.all([
      supabase.from('clients').select('*'),
      supabase.from('attendance').select('*').order('date', { ascending: false }).limit(50),
      supabase.from('weekly_tasks').select('*'),
      supabase.from('cashbook_entries').select('*').order('date', { ascending: false }).limit(30),
      supabase.from('audiograms').select('*, clients(full_name)').order('created_at', { ascending: false }).limit(20),
    ]);
    if (clientsRes.data) setClients(clientsRes.data);
    if (attendanceRes.data) setAttendance(attendanceRes.data);
    if (tasksRes.data) setTasks(tasksRes.data);
    if (cashbookRes.data) setCashbook(cashbookRes.data);
    if (audiogramsRes.data) setAudiograms(audiogramsRes.data as Audiogram[]);
    setLoading(false);
  };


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
  };

  const handleEndDay = async () => {
    if (!currentUser) return;
    const today = new Date().toISOString().split('T')[0];
    const { data } = await supabase
      .from('attendance')
      .select('*')
      .eq('user_id', currentUser.id)
      .eq('date', today)
      .single();
    if (data) {
      const timeIn = new Date(data.time_in);
      const now = new Date();
      const hours = ((now.getTime() - timeIn.getTime()) / 3600000).toFixed(2);
      await supabase.from('attendance').update({
        time_out: now.toISOString(),
        hours_worked: parseFloat(hours),
      }).eq('id', data.id);
    }
    setReportedForDuty(false);
  };

  const totalIncome = cashbook.filter(e => e.type === 'income').reduce((s, e) => s + Number(e.amount), 0);
  const totalExpenses = cashbook.filter(e => e.type === 'expense').reduce((s, e) => s + Number(e.amount), 0);
  const vulnerableClients = clients.filter(c => c.is_vulnerable).length;
  const pendingTasks = tasks.filter(t => t.status !== 'completed').length;
  const completedTasks = tasks.filter(t => t.status === 'completed').length;

  const milestoneData = [
    { stage: 'Registration', count: clients.filter(c => c.milestone === 'registration').length, color: 'bg-blue-500' },
    { stage: 'Screening', count: clients.filter(c => c.milestone === 'screening').length, color: 'bg-cyan-500' },
    { stage: 'Treatment', count: clients.filter(c => c.milestone === 'treatment').length, color: 'bg-teal-500' },
    { stage: 'Testing', count: clients.filter(c => c.milestone === 'testing').length, color: 'bg-emerald-500' },
    { stage: 'Fitting', count: clients.filter(c => c.milestone === 'fitting').length, color: 'bg-green-500' },
    { stage: 'Follow-up', count: clients.filter(c => c.milestone === 'follow_up').length, color: 'bg-amber-500' },
    { stage: 'Sign Lang', count: clients.filter(c => c.milestone === 'sign_language').length, color: 'bg-purple-500' },
    { stage: 'Closed', count: clients.filter(c => c.milestone === 'closed').length, color: 'bg-slate-500' },
  ];

  const maxMilestone = Math.max(...milestoneData.map(m => m.count), 1);
  const pendingAudiograms = audiograms.filter(a => a.status === 'pending').length;
  const approvedAudiograms = audiograms.filter(a => a.status === 'approved').length;
  const selfTests = audiograms.filter(a => a.test_type === 'self_test').length;
  const staffAssistedTests = audiograms.filter(a => a.test_type === 'staff_assisted').length;

  const isAdmin = currentUser?.role === 'super_admin' || currentUser?.role === 'cfo';
  const isStaff = currentUser?.role === 'program_manager' || currentUser?.role === 'hear_care_assistant' || currentUser?.role === 'audiology_technician';
  const isReviewer = currentUser?.role === 'super_admin' || currentUser?.email?.toLowerCase() === 'kkatebe@hotmail.com';
  const isAudiologist = currentUser?.role === 'audiology_technician' || currentUser?.role === 'super_admin' || currentUser?.role === 'hear_care_assistant' || currentUser?.role === 'program_manager';



  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-teal-200 border-t-teal-600 rounded-full animate-spin mx-auto" />
          <p className="mt-4 text-slate-500">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Welcome Header */}
      <div className="bg-gradient-to-r from-teal-600 via-teal-700 to-cyan-700 rounded-2xl p-6 lg:p-8 text-white relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/2" />
        <div className="absolute bottom-0 left-1/3 w-48 h-48 bg-white/5 rounded-full translate-y-1/2" />
        <div className="relative z-10">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-2xl lg:text-3xl font-bold">
                Welcome back, {currentUser?.full_name?.split(' ')[0]}
              </h1>
              <p className="text-teal-100 mt-1">{currentUser?.title}</p>
              <p className="text-teal-200 text-sm mt-1">
                {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
              </p>
            </div>
            {isStaff && (
              <div className="flex gap-3">
                {!reportedForDuty ? (
                  <button
                    onClick={handleReportForDuty}
                    className="flex items-center gap-2 bg-green-500 hover:bg-green-600 text-white px-5 py-3 rounded-xl font-semibold transition-colors shadow-lg"
                  >
                    <Play className="w-5 h-5" />
                    Report for Duty
                  </button>
                ) : (
                  <button
                    onClick={handleEndDay}
                    className="flex items-center gap-2 bg-red-500 hover:bg-red-600 text-white px-5 py-3 rounded-xl font-semibold transition-colors shadow-lg"
                  >
                    <Square className="w-5 h-5" />
                    End of Day
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Clients"
          value={clients.length}
          icon={<Users className="w-6 h-6" />}
          color="teal"
          trend={`${vulnerableClients} vulnerable`}
          onClick={() => setActiveView('clients')}
        />
        <StatCard
          title="Active Staff"
          value={allUsers.filter(u => u.role !== 'client').length}
          icon={<UserCheck className="w-6 h-6" />}
          color="blue"
          trend="All active"
          onClick={() => setActiveView('staff')}
        />
        <StatCard
          title="Pending Tasks"
          value={pendingTasks}
          icon={<ClipboardList className="w-6 h-6" />}
          color="amber"
          trend={`${completedTasks} completed`}
          onClick={() => setActiveView('staff')}
        />
        {isAdmin ? (
          <StatCard
            title="Net Balance"
            value={`K${(totalIncome - totalExpenses).toLocaleString()}`}
            icon={<DollarSign className="w-6 h-6" />}
            color="emerald"
            trend={totalIncome > totalExpenses ? 'Positive' : 'Deficit'}
            trendUp={totalIncome > totalExpenses}
            onClick={() => setActiveView('financials')}
          />
        ) : (
          <StatCard
            title="My Tasks"
            value={tasks.filter(t => t.assigned_to === currentUser?.id && t.status !== 'completed').length}
            icon={<FileText className="w-6 h-6" />}
            color="purple"
            trend="This week"
            onClick={() => setActiveView('staff')}
          />
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Client Milestone Funnel */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-lg font-bold text-slate-900">Client Milestone Pipeline</h3>
              <p className="text-sm text-slate-500">Current distribution across care stages</p>
            </div>
            <button onClick={() => setActiveView('clients')} className="text-sm text-teal-600 hover:text-teal-700 font-medium">
              View All
            </button>
          </div>
          <div className="space-y-3">
            {milestoneData.map((m) => (
              <div key={m.stage} className="flex items-center gap-3">
                <span className="text-sm text-slate-600 w-24 text-right">{m.stage}</span>
                <div className="flex-1 bg-slate-100 rounded-full h-8 relative overflow-hidden">
                  <div
                    className={`${m.color} h-full rounded-full transition-all duration-700 flex items-center justify-end pr-3`}
                    style={{ width: `${Math.max((m.count / maxMilestone) * 100, 8)}%` }}
                  >
                    <span className="text-white text-xs font-bold">{m.count}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h3 className="text-lg font-bold text-slate-900 mb-4">Quick Actions</h3>
          <div className="space-y-3">
            {[

              ...(isAudiologist ? [
                { label: 'Audiometer Workstation', icon: <Headphones className="w-5 h-5" />, view: 'audiometer' as ActiveView, color: 'bg-cyan-50 text-cyan-700 hover:bg-cyan-100' },
                { label: 'Hearing Aid Fitting', icon: <Package className="w-5 h-5" />, view: 'fittings' as ActiveView, color: 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100' },
              ] : []),
              { label: 'Hearing Self-Test', icon: <Volume2 className="w-5 h-5" />, view: 'self-test' as ActiveView, color: 'bg-violet-50 text-violet-700 hover:bg-violet-100' },
              ...(isReviewer ? [
                { label: 'Audiogram Review', icon: <ClipboardCheck className="w-5 h-5" />, view: 'audiogram-review' as ActiveView, color: 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100', badge: pendingAudiograms },
              ] : []),
              { label: 'Register New Client', icon: <Users className="w-5 h-5" />, view: 'clients' as ActiveView, color: 'bg-teal-50 text-teal-700 hover:bg-teal-100' },
              { label: 'View Appointments', icon: <Calendar className="w-5 h-5" />, view: 'appointments' as ActiveView, color: 'bg-blue-50 text-blue-700 hover:bg-blue-100' },
              { label: 'Staff Attendance', icon: <Clock className="w-5 h-5" />, view: 'staff' as ActiveView, color: 'bg-purple-50 text-purple-700 hover:bg-purple-100' },
              ...(isAdmin ? [
                { label: 'Financial Overview', icon: <DollarSign className="w-5 h-5" />, view: 'financials' as ActiveView, color: 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100' },
                { label: 'Board Meetings', icon: <Activity className="w-5 h-5" />, view: 'board' as ActiveView, color: 'bg-amber-50 text-amber-700 hover:bg-amber-100' },
              ] : []),
              { label: 'Sign Language', icon: <Ear className="w-5 h-5" />, view: 'sign-language' as ActiveView, color: 'bg-pink-50 text-pink-700 hover:bg-pink-100' },


            ].map((action) => (
              <button
                key={action.label}
                onClick={() => setActiveView(action.view)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl ${action.color} transition-colors text-left`}
              >
                {action.icon}
                <span className="text-sm font-medium">{action.label}</span>
                {(action as any).badge > 0 && (
                  <span className="bg-amber-500 text-white text-[10px] font-bold min-w-[20px] h-[20px] flex items-center justify-center rounded-full ml-1">
                    {(action as any).badge}
                  </span>
                )}
                <ArrowUpRight className="w-4 h-4 ml-auto opacity-50" />
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Pending Audiogram Review Alert (for reviewers) */}
      {isReviewer && pendingAudiograms > 0 && (
        <button
          onClick={() => setActiveView('audiogram-review')}
          className="w-full bg-gradient-to-r from-indigo-50 to-purple-50 rounded-2xl border-2 border-indigo-200 p-5 shadow-sm hover:shadow-md hover:border-indigo-300 transition-all text-left group"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-indigo-100 flex items-center justify-center flex-shrink-0">
              <ClipboardCheck className="w-6 h-6 text-indigo-600" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <h4 className="font-bold text-indigo-900">Audiograms Pending Review</h4>
                <span className="bg-amber-500 text-white text-xs font-bold px-2.5 py-0.5 rounded-full">
                  {pendingAudiograms}
                </span>
              </div>
              <p className="text-sm text-indigo-600 mt-0.5">
                {pendingAudiograms} audiogram{pendingAudiograms !== 1 ? 's' : ''} awaiting your review and approval. Click to open the review panel.
              </p>
            </div>
            <ArrowRight className="w-5 h-5 text-indigo-400 group-hover:text-indigo-600 group-hover:translate-x-1 transition-all flex-shrink-0" />
          </div>
        </button>
      )}

      {/* Hearing Test Engine - Dual Mode Feature Card */}

      <div className="bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-700 rounded-2xl p-6 lg:p-8 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-72 h-72 bg-white/5 rounded-full -translate-y-1/3 translate-x-1/4" />
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-white/5 rounded-full translate-y-1/3 -translate-x-1/4" />
        <div className="absolute top-1/2 right-1/4 w-32 h-32 bg-white/5 rounded-full -translate-y-1/2" />
        <div className="relative z-10">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="flex items-start gap-5">
              <div className="w-16 h-16 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center flex-shrink-0">
                <Headphones className="w-8 h-8 text-white" />
              </div>
              <div>
                <h3 className="text-xl lg:text-2xl font-bold text-white">Hearing Test Engine</h3>
                <p className="text-violet-200 mt-1 text-sm lg:text-base max-w-lg">
                  Run hearing assessments for clients or yourself. Supports self-testing and staff-assisted mode for walk-in clients without smartphones.
                </p>
                <div className="flex items-center gap-3 mt-3 flex-wrap">
                  <div className="flex items-center gap-1.5 text-xs text-white/80 bg-white/10 px-3 py-1.5 rounded-full">
                    <BarChart3 className="w-3.5 h-3.5" />
                    <span>{audiograms.length} total tests</span>
                  </div>
                  {pendingAudiograms > 0 && (
                    <div className="flex items-center gap-1.5 text-xs text-amber-200 bg-amber-500/20 px-3 py-1.5 rounded-full">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{pendingAudiograms} pending review</span>
                    </div>
                  )}
                  {approvedAudiograms > 0 && (
                    <div className="flex items-center gap-1.5 text-xs text-green-200 bg-green-500/20 px-3 py-1.5 rounded-full">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{approvedAudiograms} approved</span>
                    </div>
                  )}
                  <div className="flex items-center gap-1.5 text-xs text-white/80 bg-white/10 px-3 py-1.5 rounded-full">
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>{selfTests} self-tests</span>
                  </div>
                  {staffAssistedTests > 0 && (
                    <div className="flex items-center gap-1.5 text-xs text-cyan-200 bg-cyan-500/20 px-3 py-1.5 rounded-full">
                      <Users className="w-3.5 h-3.5" />
                      <span>{staffAssistedTests} staff-assisted</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="flex flex-col gap-3 flex-shrink-0">
              <button
                onClick={() => setActiveView('self-test')}
                className="flex items-center justify-center gap-2 bg-white text-purple-700 hover:bg-purple-50 px-6 py-3.5 rounded-xl font-semibold transition-colors shadow-lg text-sm"
              >
                <Play className="w-5 h-5" />
                Start Hearing Test
              </button>
              <button
                onClick={() => setActiveView('self-test')}
                className="flex items-center justify-center gap-2 bg-teal-500 hover:bg-teal-600 text-white px-6 py-3.5 rounded-xl font-semibold transition-colors shadow-lg text-sm"
              >
                <Users className="w-5 h-5" />
                Start Hearing Test (Client Mode)
              </button>
            </div>
          </div>

          {/* Dual Mode Info */}
          <div className="mt-6 pt-5 border-t border-white/10">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/10">
                <div className="flex items-center gap-2 mb-2">
                  <Smartphone className="w-4 h-4 text-violet-200" />
                  <h4 className="text-sm font-bold text-white">Mode 1: Client Self-Test</h4>
                </div>
                <p className="text-xs text-white/60">Client uses their own device to take the test independently. Results are automatically submitted for review.</p>
              </div>
              <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/10">
                <div className="flex items-center gap-2 mb-2">
                  <Monitor className="w-4 h-4 text-teal-200" />
                  <h4 className="text-sm font-bold text-white">Mode 2: Staff-Assisted Test</h4>
                </div>
                <p className="text-xs text-white/60">Staff runs the test on behalf of walk-in clients. Select or register a client, then guide them through the tones.</p>
              </div>
            </div>
          </div>

          {/* Recent Test Results */}
          {audiograms.filter(a => a.test_type === 'self_test' || a.test_type === 'staff_assisted').length > 0 && (
            <div className="mt-5 pt-5 border-t border-white/10">
              <p className="text-xs font-semibold text-white/60 uppercase tracking-wider mb-3">Recent Test Submissions</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {audiograms
                  .filter(a => a.test_type === 'self_test' || a.test_type === 'staff_assisted')
                  .slice(0, 3)
                  .map((audiogram) => (
                    <div
                      key={audiogram.id}
                      className="bg-white/10 backdrop-blur-sm rounded-xl p-3.5 border border-white/10 hover:bg-white/15 transition-colors"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-white/90">
                            {(audiogram as any).clients?.full_name || 'Client'}
                          </span>
                          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                            audiogram.test_type === 'staff_assisted'
                              ? 'bg-teal-500/30 text-teal-200'
                              : 'bg-violet-500/30 text-violet-200'
                          }`}>
                            {audiogram.test_type === 'staff_assisted' ? 'ASSISTED' : 'SELF'}
                          </span>
                        </div>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          audiogram.status === 'approved'
                            ? 'bg-green-500/30 text-green-200'
                            : audiogram.status === 'rejected'
                            ? 'bg-red-500/30 text-red-200'
                            : 'bg-amber-500/30 text-amber-200'
                        }`}>
                          {audiogram.status}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-white/60">
                        <span>{new Date(audiogram.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                        <span>R: {audiogram.right_ear_data?.length || 0} pts</span>
                        <span>L: {audiogram.left_ear_data?.length || 0} pts</span>
                        {audiogram.conducted_by_name && (
                          <span className="text-teal-200">by {audiogram.conducted_by_name.split(' ')[0]}</span>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      </div>



      {/* Financial Summary (Admin only) */}
      {isAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-lg font-bold text-slate-900 mb-4">Recent Transactions</h3>
            <div className="space-y-3">
              {cashbook.slice(0, 5).map((entry) => (
                <div key={entry.id} className="flex items-center justify-between py-2 border-b border-slate-50 last:border-0">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${entry.type === 'income' ? 'bg-green-50' : 'bg-red-50'}`}>
                      {entry.type === 'income' ? (
                        <ArrowUpRight className="w-5 h-5 text-green-600" />
                      ) : (
                        <ArrowDownRight className="w-5 h-5 text-red-600" />
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-slate-900">{entry.description}</p>
                      <p className="text-xs text-slate-500">{entry.category} &middot; {new Date(entry.date).toLocaleDateString()}</p>
                    </div>
                  </div>
                  <span className={`text-sm font-bold ${entry.type === 'income' ? 'text-green-600' : 'text-red-600'}`}>
                    {entry.type === 'income' ? '+' : '-'}K{Number(entry.amount).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Compliance Alerts */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-lg font-bold text-slate-900 mb-4">Compliance & Alerts</h3>
            <div className="space-y-3">
              <ComplianceItem
                title="NAPSA Contributions"
                deadline="5th of each month"
                daysLeft={getDaysUntilDate(5)}
                status={getDaysUntilDate(5) <= 5 ? 'warning' : 'ok'}
              />
              <ComplianceItem
                title="ZRA Tax Filing"
                deadline="10th of each month"
                daysLeft={getDaysUntilDate(10)}
                status={getDaysUntilDate(10) <= 5 ? 'warning' : 'ok'}
              />
              <ComplianceItem
                title="Next Board Meeting"
                deadline="May 30, 2026"
                daysLeft={Math.ceil((new Date('2026-05-30').getTime() - Date.now()) / 86400000)}
                status={Math.ceil((new Date('2026-05-30').getTime() - Date.now()) / 86400000) <= 14 ? 'warning' : 'ok'}
              />
              <div className="mt-4 p-4 bg-amber-50 rounded-xl border border-amber-200">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-amber-800">Vulnerable Clients</p>
                    <p className="text-xs text-amber-600 mt-1">{vulnerableClients} clients flagged for fee exemption</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Staff Tasks (for non-admin) */}
      {isStaff && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h3 className="text-lg font-bold text-slate-900 mb-4">My Tasks This Week</h3>
          {tasks.filter(t => t.assigned_to === currentUser?.id).length === 0 ? (
            <p className="text-slate-500 text-sm">No tasks assigned yet.</p>
          ) : (
            <div className="space-y-3">
              {tasks.filter(t => t.assigned_to === currentUser?.id).map((task) => (
                <div key={task.id} className="flex items-center justify-between p-4 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className={`w-3 h-3 rounded-full ${
                      task.priority === 'urgent' ? 'bg-red-500' :
                      task.priority === 'high' ? 'bg-amber-500' :
                      task.priority === 'medium' ? 'bg-blue-500' : 'bg-slate-400'
                    }`} />
                    <div>
                      <p className="text-sm font-medium text-slate-900">{task.title}</p>
                      <p className="text-xs text-slate-500">Due: {new Date(task.end_date).toLocaleDateString()}</p>
                    </div>
                  </div>
                  <span className={`text-xs font-medium px-3 py-1 rounded-full ${
                    task.status === 'completed' ? 'bg-green-100 text-green-700' :
                    task.status === 'in_progress' ? 'bg-blue-100 text-blue-700' :
                    'bg-slate-100 text-slate-600'
                  }`}>
                    {task.status.replace('_', ' ')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// Helper components
const StatCard: React.FC<{
  title: string;
  value: string | number;
  icon: React.ReactNode;
  color: string;
  trend?: string;
  trendUp?: boolean;
  onClick?: () => void;
}> = ({ title, value, icon, color, trend, trendUp, onClick }) => {
  const colorMap: Record<string, string> = {
    teal: 'bg-teal-50 text-teal-600',
    blue: 'bg-blue-50 text-blue-600',
    amber: 'bg-amber-50 text-amber-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    purple: 'bg-purple-50 text-purple-600',
  };

  return (
    <button
      onClick={onClick}
      className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-all text-left group"
    >
      <div className="flex items-center justify-between mb-3">
        <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${colorMap[color] || colorMap.teal}`}>
          {icon}
        </div>
        <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-teal-500 transition-colors" />
      </div>
      <p className="text-2xl font-bold text-slate-900">{value}</p>
      <p className="text-sm text-slate-500 mt-1">{title}</p>
      {trend && (
        <p className={`text-xs mt-2 font-medium ${trendUp === true ? 'text-green-600' : trendUp === false ? 'text-red-600' : 'text-slate-400'}`}>
          {trend}
        </p>
      )}
    </button>
  );
};

const ComplianceItem: React.FC<{
  title: string;
  deadline: string;
  daysLeft: number;
  status: 'ok' | 'warning';
}> = ({ title, deadline, daysLeft, status }) => (
  <div className={`flex items-center justify-between p-3 rounded-xl border ${
    status === 'warning' ? 'bg-red-50 border-red-200' : 'bg-green-50 border-green-200'
  }`}>
    <div className="flex items-center gap-3">
      {status === 'warning' ? (
        <AlertTriangle className="w-5 h-5 text-red-500" />
      ) : (
        <CheckCircle2 className="w-5 h-5 text-green-500" />
      )}
      <div>
        <p className="text-sm font-medium text-slate-900">{title}</p>
        <p className="text-xs text-slate-500">{deadline}</p>
      </div>
    </div>
    <span className={`text-xs font-bold ${status === 'warning' ? 'text-red-600' : 'text-green-600'}`}>
      {daysLeft}d left
    </span>
  </div>
);

function getDaysUntilDate(dayOfMonth: number): number {
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth(), dayOfMonth);
  if (target < now) target.setMonth(target.getMonth() + 1);
  return Math.ceil((target.getTime() - now.getTime()) / 86400000);
}

export default DashboardView;
