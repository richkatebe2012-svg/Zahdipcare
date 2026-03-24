import React, { useEffect, useState } from 'react';
import { useAppContext } from '@/contexts/AppContext';
import { supabase } from '@/lib/supabase';
import type { CashbookEntry, Payroll } from '@/types';
import { toast } from '@/components/ui/use-toast';
import SignDocumentModal from '@/components/signatures/SignDocumentModal';
import SignatureBadge from '@/components/signatures/SignatureBadge';
import {
  DollarSign, Plus, TrendingUp, TrendingDown, BookOpen, CreditCard,
  ShieldCheck, X, ArrowUpRight, ArrowDownRight, FileText, CheckCircle2,
  AlertTriangle, Clock, PenTool
} from 'lucide-react';

type FinTab = 'cashbook' | 'payroll' | 'compliance';

const FinancialsView: React.FC = () => {
  const { currentUser, allUsers } = useAppContext();
  const [activeTab, setActiveTab] = useState<FinTab>('cashbook');
  const [cashbook, setCashbook] = useState<CashbookEntry[]>([]);
  const [payroll, setPayroll] = useState<Payroll[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [signingPayroll, setSigningPayroll] = useState<Payroll | null>(null);
  const [signingRole, setSigningRole] = useState<'cfo' | 'ceo'>('cfo');

  useEffect(() => {
    loadData();
  }, [activeTab]);

  const loadData = async () => {
    setLoading(true);
    if (activeTab === 'cashbook') {
      const { data } = await supabase.from('cashbook_entries').select('*').order('date', { ascending: false });
      if (data) setCashbook(data);
    } else if (activeTab === 'payroll') {
      const { data } = await supabase.from('payroll').select('*, users(*)').order('created_at', { ascending: false });
      if (data) setPayroll(data);
    }
    setLoading(false);
  };

  const totalIncome = cashbook.filter(e => e.type === 'income').reduce((s, e) => s + Number(e.amount), 0);
  const totalExpenses = cashbook.filter(e => e.type === 'expense').reduce((s, e) => s + Number(e.amount), 0);
  const balance = totalIncome - totalExpenses;

  // Cashbook form
  const [cashForm, setCashForm] = useState({ description: '', type: 'income' as 'income' | 'expense', category: '', amount: '' });

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cashForm.description || !cashForm.amount) return;
    await supabase.from('cashbook_entries').insert({
      ...cashForm,
      amount: parseFloat(cashForm.amount),
      recorded_by: currentUser?.id,
    });
    toast({ title: 'Entry Added' });
    setCashForm({ description: '', type: 'income', category: '', amount: '' });
    setShowForm(false);
    loadData();
  };

  // Payroll form
  const [payrollForm, setPayrollForm] = useState({ user_id: '', month: '', basic_salary: '', deductions: '0' });

  const handleCreatePayroll = async (e: React.FormEvent) => {
    e.preventDefault();
    const basic = parseFloat(payrollForm.basic_salary);
    const ded = parseFloat(payrollForm.deductions || '0');
    await supabase.from('payroll').insert({
      ...payrollForm,
      basic_salary: basic,
      deductions: ded,
      net_salary: basic - ded,
    });
    toast({ title: 'Payroll Created' });
    setPayrollForm({ user_id: '', month: '', basic_salary: '', deductions: '0' });
    setShowForm(false);
    loadData();
  };

  const handlePayrollAction = async (id: string, action: string) => {
    const updates: any = {};
    if (action === 'mark_paid') {
      updates.status = 'paid';
      await supabase.from('payroll').update(updates).eq('id', id);
      toast({ title: 'Payroll Marked as Paid' });
      loadData();
    }
  };

  const handlePayrollSign = (p: Payroll, role: 'cfo' | 'ceo') => {
    setSigningPayroll(p);
    setSigningRole(role);
  };

  const handlePayrollSigned = async () => {
    if (!signingPayroll || !currentUser) return;
    // Update payroll status after signing
    const updates: any = {};
    if (signingRole === 'cfo') {
      updates.status = 'cfo_signed';
      updates.cfo_signature = currentUser.full_name;
    } else {
      updates.status = 'ceo_approved';
      updates.ceo_signature = currentUser.full_name;
    }
    await supabase.from('payroll').update(updates).eq('id', signingPayroll.id);
    setSigningPayroll(null);
    loadData();
  };

  const staffUsers = allUsers.filter(u => u.role !== 'client');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Financial Management</h2>
          <p className="text-slate-500 text-sm">Cashbook, payroll, and compliance tracking</p>
        </div>
        {activeTab !== 'compliance' && (
          <button onClick={() => setShowForm(true)}
            className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-4 py-2.5 rounded-xl font-medium transition-colors">
            <Plus className="w-4 h-4" /> {activeTab === 'cashbook' ? 'Add Entry' : 'Create Payroll'}
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit">
        {[
          { id: 'cashbook' as FinTab, label: 'Cashbook', icon: <BookOpen className="w-4 h-4" /> },
          { id: 'payroll' as FinTab, label: 'Payroll', icon: <CreditCard className="w-4 h-4" /> },
          { id: 'compliance' as FinTab, label: 'Compliance', icon: <ShieldCheck className="w-4 h-4" /> },
        ].map((tab) => (
          <button key={tab.id} onClick={() => { setActiveTab(tab.id); setShowForm(false); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === tab.id ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
            }`}>
            {tab.icon} {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'cashbook' && (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-2xl p-5 text-white">
              <div className="flex items-center gap-2 mb-2 opacity-80">
                <TrendingUp className="w-5 h-5" />
                <span className="text-sm font-medium">Total Income</span>
              </div>
              <p className="text-3xl font-bold">K{totalIncome.toLocaleString()}</p>
            </div>
            <div className="bg-gradient-to-br from-red-500 to-red-600 rounded-2xl p-5 text-white">
              <div className="flex items-center gap-2 mb-2 opacity-80">
                <TrendingDown className="w-5 h-5" />
                <span className="text-sm font-medium">Total Expenses</span>
              </div>
              <p className="text-3xl font-bold">K{totalExpenses.toLocaleString()}</p>
            </div>
            <div className={`bg-gradient-to-br ${balance >= 0 ? 'from-teal-500 to-teal-600' : 'from-amber-500 to-amber-600'} rounded-2xl p-5 text-white`}>
              <div className="flex items-center gap-2 mb-2 opacity-80">
                <DollarSign className="w-5 h-5" />
                <span className="text-sm font-medium">Net Balance</span>
              </div>
              <p className="text-3xl font-bold">K{balance.toLocaleString()}</p>
            </div>
          </div>

          {/* Add Entry Form */}
          {showForm && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-slate-900">Add Cashbook Entry</h3>
                <button onClick={() => setShowForm(false)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
              </div>
              <form onSubmit={handleAddEntry} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Type</label>
                    <select value={cashForm.type} onChange={(e) => setCashForm(p => ({ ...p, type: e.target.value as any }))}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none">
                      <option value="income">Income</option>
                      <option value="expense">Expense</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Description *</label>
                    <input value={cashForm.description} onChange={(e) => setCashForm(p => ({ ...p, description: e.target.value }))}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none" required />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Category</label>
                    <select value={cashForm.category} onChange={(e) => setCashForm(p => ({ ...p, category: e.target.value }))}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none">
                      <option value="">Select...</option>
                      {['Services', 'Grants', 'Donations', 'Equipment', 'Operations', 'Salaries', 'Utilities', 'Other'].map(c => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Amount (ZMW) *</label>
                    <input type="number" step="0.01" value={cashForm.amount} onChange={(e) => setCashForm(p => ({ ...p, amount: e.target.value }))}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none" required />
                  </div>
                </div>
                <div className="flex gap-3">
                  <button type="submit" className="bg-teal-600 hover:bg-teal-700 text-white px-5 py-2.5 rounded-xl font-medium transition-colors">Add Entry</button>
                  <button type="button" onClick={() => setShowForm(false)} className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium transition-colors">Cancel</button>
                </div>
              </form>
            </div>
          )}

          {/* Cashbook Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-slate-50">
                    <th className="text-left text-xs font-semibold text-slate-500 uppercase px-4 py-3">Date</th>
                    <th className="text-left text-xs font-semibold text-slate-500 uppercase px-4 py-3">Description</th>
                    <th className="text-left text-xs font-semibold text-slate-500 uppercase px-4 py-3">Category</th>
                    <th className="text-left text-xs font-semibold text-slate-500 uppercase px-4 py-3">Type</th>
                    <th className="text-right text-xs font-semibold text-slate-500 uppercase px-4 py-3">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {cashbook.map((entry) => (
                    <tr key={entry.id} className="border-t border-slate-50 hover:bg-slate-50/50">
                      <td className="px-4 py-3 text-sm text-slate-600">{new Date(entry.date).toLocaleDateString()}</td>
                      <td className="px-4 py-3 text-sm font-medium text-slate-900">{entry.description}</td>
                      <td className="px-4 py-3 text-sm text-slate-600">{entry.category || '-'}</td>
                      <td className="px-4 py-3">
                        <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${
                          entry.type === 'income' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                        }`}>{entry.type}</span>
                      </td>
                      <td className={`px-4 py-3 text-sm font-bold text-right ${entry.type === 'income' ? 'text-green-600' : 'text-red-600'}`}>
                        {entry.type === 'income' ? '+' : '-'}K{Number(entry.amount).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {activeTab === 'payroll' && (
        <>
          {showForm && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-slate-900">Create Payroll</h3>
                <button onClick={() => setShowForm(false)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
              </div>
              <form onSubmit={handleCreatePayroll} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Staff Member *</label>
                    <select value={payrollForm.user_id} onChange={(e) => setPayrollForm(p => ({ ...p, user_id: e.target.value }))}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none" required>
                      <option value="">Select...</option>
                      {staffUsers.map(u => <option key={u.id} value={u.id}>{u.full_name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Month *</label>
                    <input type="month" value={payrollForm.month} onChange={(e) => setPayrollForm(p => ({ ...p, month: e.target.value }))}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none" required />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Basic Salary (ZMW) *</label>
                    <input type="number" step="0.01" value={payrollForm.basic_salary} onChange={(e) => setPayrollForm(p => ({ ...p, basic_salary: e.target.value }))}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none" required />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Deductions</label>
                    <input type="number" step="0.01" value={payrollForm.deductions} onChange={(e) => setPayrollForm(p => ({ ...p, deductions: e.target.value }))}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none" />
                  </div>
                </div>
                <div className="flex gap-3">
                  <button type="submit" className="bg-teal-600 hover:bg-teal-700 text-white px-5 py-2.5 rounded-xl font-medium transition-colors">Create Payroll</button>
                  <button type="button" onClick={() => setShowForm(false)} className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium transition-colors">Cancel</button>
                </div>
              </form>
            </div>
          )}

          <div className="space-y-3">
            {payroll.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
                <CreditCard className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <p className="text-slate-500">No payroll records yet</p>
              </div>
            ) : (
              payroll.map((p) => (
                <div key={p.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-semibold text-slate-900">{(p as any).users?.full_name || 'Staff'}</p>
                      <p className="text-sm text-slate-500">{p.month}</p>
                    </div>
                    <div className="text-right flex items-center gap-3">
                      <SignatureBadge
                        documentType="payroll"
                        documentId={p.id}
                        compact
                      />
                      <div>
                        <p className="text-lg font-bold text-slate-900">K{Number(p.net_salary).toLocaleString()}</p>
                        <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${
                          p.status === 'paid' ? 'bg-green-100 text-green-700' :
                          p.status === 'ceo_approved' ? 'bg-blue-100 text-blue-700' :
                          p.status === 'cfo_signed' ? 'bg-purple-100 text-purple-700' :
                          'bg-slate-100 text-slate-600'
                        }`}>{p.status.replace('_', ' ')}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2 mt-3 pt-3 border-t border-slate-100 flex-wrap items-center">
                    <div className="text-xs text-slate-500">Basic: K{Number(p.basic_salary).toLocaleString()}</div>
                    <div className="text-xs text-slate-500">Deductions: K{Number(p.deductions).toLocaleString()}</div>
                    {p.cfo_signature && (
                      <div className="flex items-center gap-1 text-xs text-purple-600 bg-purple-50 px-2 py-0.5 rounded-full">
                        <ShieldCheck className="w-3 h-3" /> CFO: {p.cfo_signature}
                      </div>
                    )}
                    {p.ceo_signature && (
                      <div className="flex items-center gap-1 text-xs text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">
                        <ShieldCheck className="w-3 h-3" /> CEO: {p.ceo_signature}
                      </div>
                    )}
                  </div>
                  <div className="flex gap-2 mt-3 flex-wrap">
                    {p.status === 'draft' && currentUser?.role === 'cfo' && (
                      <button
                        onClick={() => handlePayrollSign(p, 'cfo')}
                        className="text-sm text-purple-600 hover:bg-purple-50 px-3 py-1.5 rounded-lg transition-colors font-medium flex items-center gap-1 border border-purple-200"
                      >
                        <PenTool className="w-4 h-4" /> Sign as CFO
                      </button>
                    )}
                    {p.status === 'cfo_signed' && currentUser?.role === 'super_admin' && (
                      <button
                        onClick={() => handlePayrollSign(p, 'ceo')}
                        className="text-sm text-blue-600 hover:bg-blue-50 px-3 py-1.5 rounded-lg transition-colors font-medium flex items-center gap-1 border border-blue-200"
                      >
                        <PenTool className="w-4 h-4" /> Approve & Sign as CEO
                      </button>
                    )}
                    {p.status === 'ceo_approved' && (
                      <button onClick={() => handlePayrollAction(p.id, 'mark_paid')}
                        className="text-sm text-green-600 hover:bg-green-50 px-3 py-1.5 rounded-lg transition-colors font-medium flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4" /> Mark as Paid
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      )}

      {activeTab === 'compliance' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <ComplianceCard
              title="NAPSA Contributions"
              description="National Pension Scheme Authority contributions"
              deadline="5th of each month"
              alertDay={5}
              deadlineDay={10}
            />
            <ComplianceCard
              title="ZRA Tax Filing"
              description="Zambia Revenue Authority tax submissions"
              deadline="10th of each month"
              alertDay={5}
              deadlineDay={10}
            />
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-lg font-bold text-slate-900 mb-4">Compliance Calendar</h3>
            <div className="space-y-3">
              {[
                { month: 'January', napsa: true, zra: true },
                { month: 'February', napsa: true, zra: true },
                { month: 'March', napsa: true, zra: false },
                { month: 'April', napsa: false, zra: false },
              ].map((m) => (
                <div key={m.month} className="flex items-center justify-between p-3 rounded-xl bg-slate-50">
                  <span className="text-sm font-medium text-slate-900">{m.month} 2026</span>
                  <div className="flex gap-2">
                    <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${m.napsa ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                      NAPSA {m.napsa ? 'Paid' : 'Pending'}
                    </span>
                    <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${m.zra ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                      ZRA {m.zra ? 'Filed' : 'Pending'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Sign Payroll Modal */}
      {signingPayroll && (
        <SignDocumentModal
          isOpen={!!signingPayroll}
          onClose={() => setSigningPayroll(null)}
          onSigned={handlePayrollSigned}
          documentType="payroll"
          documentId={signingPayroll.id}
          documentTitle={`Payroll - ${(signingPayroll as any).users?.full_name || 'Staff'} (${signingPayroll.month})`}
          documentDescription={`Net salary: K${Number(signingPayroll.net_salary).toLocaleString()} | ${signingRole === 'cfo' ? 'CFO Signature' : 'CEO Approval'}`}
        />
      )}
    </div>
  );
};

const ComplianceCard: React.FC<{
  title: string;
  description: string;
  deadline: string;
  alertDay: number;
  deadlineDay: number;
}> = ({ title, description, deadline, alertDay, deadlineDay }) => {
  const now = new Date();
  const day = now.getDate();
  const daysUntilDeadline = deadlineDay >= day ? deadlineDay - day : 30 - day + deadlineDay;
  const isAlert = daysUntilDeadline <= 5;

  return (
    <div className={`rounded-2xl border p-6 ${isAlert ? 'bg-red-50 border-red-200' : 'bg-white border-slate-200'} shadow-sm`}>
      <div className="flex items-start gap-3">
        {isAlert ? <AlertTriangle className="w-6 h-6 text-red-500 flex-shrink-0" /> : <ShieldCheck className="w-6 h-6 text-green-500 flex-shrink-0" />}
        <div>
          <h4 className="font-semibold text-slate-900">{title}</h4>
          <p className="text-sm text-slate-500 mt-1">{description}</p>
          <p className="text-sm text-slate-600 mt-2">Deadline: <span className="font-medium">{deadline}</span></p>
          <div className="mt-3 flex items-center gap-2">
            <Clock className="w-4 h-4 text-slate-400" />
            <span className={`text-sm font-medium ${isAlert ? 'text-red-600' : 'text-green-600'}`}>
              {daysUntilDeadline} days until next deadline
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FinancialsView;
