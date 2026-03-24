import React, { useEffect, useState } from 'react';
import { useAppContext } from '@/contexts/AppContext';
import { supabase } from '@/lib/supabase';
import type { BoardMeeting } from '@/types';
import { toast } from '@/components/ui/use-toast';
import SignDocumentModal from '@/components/signatures/SignDocumentModal';
import SignatureBadge from '@/components/signatures/SignatureBadge';
import {
  Building2, Calendar, FileText, PenTool, Users, Clock,
  CheckCircle2, AlertTriangle, Plus, X, Edit2, ShieldCheck
} from 'lucide-react';

const BoardView: React.FC = () => {
  const { currentUser } = useAppContext();
  const [meetings, setMeetings] = useState<BoardMeeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingMinutes, setEditingMinutes] = useState<string | null>(null);
  const [minutesText, setMinutesText] = useState('');
  const [signingMeeting, setSigningMeeting] = useState<BoardMeeting | null>(null);

  useEffect(() => {
    loadMeetings();
  }, []);

  const loadMeetings = async () => {
    setLoading(true);
    const { data } = await supabase.from('board_meetings').select('*').order('date', { ascending: true });
    if (data) setMeetings(data);
    setLoading(false);
  };

  const handleUpdateMinutes = async (id: string) => {
    await supabase.from('board_meetings').update({ minutes: minutesText }).eq('id', id);
    toast({ title: 'Minutes Updated' });
    setEditingMinutes(null);
    loadMeetings();
  };

  const handleUpdateStatus = async (id: string, status: string) => {
    await supabase.from('board_meetings').update({ status }).eq('id', id);
    toast({ title: 'Meeting Status Updated' });
    loadMeetings();
  };

  const getDaysUntil = (date: string) => {
    return Math.ceil((new Date(date).getTime() - Date.now()) / 86400000);
  };

  const fixedDates = [
    { date: '2026-01-30', label: 'January 30' },
    { date: '2026-05-30', label: 'May 30' },
    { date: '2026-09-30', label: 'September 30' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Board Governance</h2>
        <p className="text-slate-500 text-sm">Meeting management, minutes, and digital signatures</p>
      </div>

      {/* Meeting Schedule */}
      <div className="bg-gradient-to-r from-slate-800 to-slate-900 rounded-2xl p-6 text-white">
        <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
          <Calendar className="w-5 h-5 text-amber-400" />
          Board Meeting Schedule 2026
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {fixedDates.map((fd) => {
            const daysUntil = getDaysUntil(fd.date);
            const isPast = daysUntil < 0;
            const isUpcoming = daysUntil > 0 && daysUntil <= 14;
            return (
              <div key={fd.date} className={`rounded-xl p-4 border ${
                isPast ? 'bg-white/5 border-white/10' :
                isUpcoming ? 'bg-amber-500/20 border-amber-400/30' :
                'bg-white/10 border-white/10'
              }`}>
                <p className="text-2xl font-bold">{fd.label}</p>
                <p className="text-sm opacity-70 mt-1">
                  {isPast ? 'Completed' : `${daysUntil} days away`}
                </p>
                {isUpcoming && (
                  <div className="flex items-center gap-1 mt-2 text-amber-400 text-xs font-medium">
                    <AlertTriangle className="w-3 h-3" />
                    14-day reminder active
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Digital Signature Info Banner */}
      <div className="bg-gradient-to-r from-indigo-50 to-purple-50 rounded-2xl p-4 border border-indigo-200">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center flex-shrink-0">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-indigo-900">Digital Signature System Active</h4>
            <p className="text-xs text-indigo-700 mt-0.5">
              Board minutes can now be signed with verified digital signatures. Each signature is cryptographically hashed and timestamped.
              Go to Settings &gt; My Signature to set up your signature.
            </p>
          </div>
        </div>
      </div>

      {/* Meetings List */}
      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="w-8 h-8 border-3 border-teal-200 border-t-teal-600 rounded-full animate-spin" />
        </div>
      ) : (
        <div className="space-y-4">
          {meetings.map((meeting) => {
            return (
              <div key={meeting.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h4 className="text-lg font-bold text-slate-900">{meeting.title}</h4>
                      <p className="text-sm text-slate-500 flex items-center gap-2 mt-1">
                        <Calendar className="w-4 h-4" />
                        {new Date(meeting.date).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <SignatureBadge
                        documentType="board_minutes"
                        documentId={meeting.id}
                        showDetails
                      />
                      <span className={`text-xs font-medium px-3 py-1 rounded-full ${
                        meeting.status === 'completed' ? 'bg-green-100 text-green-700' :
                        meeting.status === 'in_progress' ? 'bg-blue-100 text-blue-700' :
                        'bg-amber-100 text-amber-700'
                      }`}>{meeting.status}</span>
                    </div>
                  </div>

                  {/* Agenda */}
                  {meeting.agenda && (
                    <div className="mb-4">
                      <h5 className="text-sm font-semibold text-slate-700 mb-1">Agenda</h5>
                      <p className="text-sm text-slate-600 bg-slate-50 rounded-xl p-3">{meeting.agenda}</p>
                    </div>
                  )}

                  {/* Minutes */}
                  <div className="mb-4">
                    <div className="flex items-center justify-between mb-1">
                      <h5 className="text-sm font-semibold text-slate-700">Minutes</h5>
                      {meeting.status !== 'scheduled' && editingMinutes !== meeting.id && (
                        <button onClick={() => { setEditingMinutes(meeting.id); setMinutesText(meeting.minutes || ''); }}
                          className="text-xs text-teal-600 hover:text-teal-700 flex items-center gap-1">
                          <Edit2 className="w-3 h-3" /> Edit
                        </button>
                      )}
                    </div>
                    {editingMinutes === meeting.id ? (
                      <div className="space-y-2">
                        <textarea
                          value={minutesText}
                          onChange={(e) => setMinutesText(e.target.value)}
                          className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none min-h-[120px]"
                          placeholder="Record meeting minutes..."
                        />
                        <div className="flex gap-2">
                          <button onClick={() => handleUpdateMinutes(meeting.id)}
                            className="bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors">Save</button>
                          <button onClick={() => setEditingMinutes(null)}
                            className="px-4 py-2 rounded-lg border border-slate-300 text-slate-600 text-sm font-medium transition-colors">Cancel</button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-slate-600 bg-slate-50 rounded-xl p-3">
                        {meeting.minutes || 'No minutes recorded yet.'}
                      </p>
                    )}
                  </div>

                  {/* Legacy Signatures (from old system) */}
                  {meeting.signatures && meeting.signatures.length > 0 && (
                    <div className="mb-4">
                      <h5 className="text-sm font-semibold text-slate-700 mb-2">Legacy Signatures</h5>
                      <div className="flex flex-wrap gap-2">
                        {meeting.signatures.map((sig: any, i: number) => (
                          <div key={i} className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                            <PenTool className="w-4 h-4 text-slate-400" />
                            <div>
                              <p className="text-xs font-medium text-slate-700">{sig.name}</p>
                              <p className="text-[10px] text-slate-500">{sig.role}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex flex-wrap gap-2 pt-4 border-t border-slate-100">
                    {meeting.status === 'scheduled' && (
                      <button onClick={() => handleUpdateStatus(meeting.id, 'in_progress')}
                        className="text-sm text-blue-600 hover:bg-blue-50 px-3 py-1.5 rounded-lg transition-colors font-medium">
                        Start Meeting
                      </button>
                    )}
                    {meeting.status === 'in_progress' && (
                      <button onClick={() => handleUpdateStatus(meeting.id, 'completed')}
                        className="text-sm text-green-600 hover:bg-green-50 px-3 py-1.5 rounded-lg transition-colors font-medium flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4" /> Complete Meeting
                      </button>
                    )}
                    {meeting.minutes && (
                      <button
                        onClick={() => setSigningMeeting(meeting)}
                        className="text-sm text-indigo-600 hover:bg-indigo-50 px-3 py-1.5 rounded-lg transition-colors font-medium flex items-center gap-1 border border-indigo-200"
                      >
                        <PenTool className="w-4 h-4" /> Sign Minutes Digitally
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {meetings.length === 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
              <Building2 className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-500">No board meetings recorded yet.</p>
            </div>
          )}
        </div>
      )}

      {/* Sign Document Modal */}
      {signingMeeting && (
        <SignDocumentModal
          isOpen={!!signingMeeting}
          onClose={() => setSigningMeeting(null)}
          onSigned={() => {
            setSigningMeeting(null);
            loadMeetings();
          }}
          documentType="board_minutes"
          documentId={signingMeeting.id}
          documentTitle={signingMeeting.title}
          documentDescription={`Board meeting minutes from ${new Date(signingMeeting.date).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}`}
        />
      )}
    </div>
  );
};

export default BoardView;
