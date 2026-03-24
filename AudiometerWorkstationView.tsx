import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useAppContext } from '@/contexts/AppContext';
import { supabase } from '@/lib/supabase';
import { toast } from '@/components/ui/use-toast';
import ClientSelector from '@/components/self-test/ClientSelector';
import type { AudiogramPoint, Client, Audiogram } from '@/types';
import {
  Activity, Volume2, VolumeX, Play, Square, CheckCircle2, ArrowRight,
  Ear, RotateCcw, Send, AlertTriangle, Info, Headphones,
  Users, UserCheck, ArrowLeft, Shield, Smartphone, Monitor,
  ClipboardCheck, Clock, User as UserIcon, Search, Filter,
  BarChart3, Calendar, FileText, Plus, ChevronDown, ChevronUp,
  Sliders, Zap, RefreshCw, PenTool, ListChecks, Loader2,
  XCircle, Mic, Settings2, Gauge
} from 'lucide-react';

const FREQUENCIES = [250, 500, 1000, 2000, 4000, 8000];
const FREQ_LABELS = ['250 Hz', '500 Hz', '1 kHz', '2 kHz', '4 kHz', '8 kHz'];
const DB_LEVELS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90];
const DB_LEVELS_SIMPLE = [10, 20, 30, 40, 50, 60, 70, 80];

type WorkstationTab = 'audiometer' | 'manual-entry' | 'my-tests' | 'queue';
type TestPhase = 'idle' | 'client-select' | 'testing' | 'results';
type EarSide = 'left' | 'right';
type ConductionType = 'air' | 'bone';

const AudiometerWorkstationView: React.FC = () => {
  const { currentUser, setActiveView, allUsers, refreshData } = useAppContext();
  const [activeTab, setActiveTab] = useState<WorkstationTab>('audiometer');
  const [myAudiograms, setMyAudiograms] = useState<Audiogram[]>([]);
  const [allClients, setAllClients] = useState<Client[]>([]);
  const [todayAppointments, setTodayAppointments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(true);

  // Audiometer state
  const [phase, setPhase] = useState<TestPhase>('idle');
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [currentEar, setCurrentEar] = useState<EarSide>('right');
  const [currentFreqIdx, setCurrentFreqIdx] = useState(0);
  const [currentDbLevel, setCurrentDbLevel] = useState(30);
  const [conductionType, setConductionType] = useState<ConductionType>('air');
  const [isPlaying, setIsPlaying] = useState(false);
  const [leftEarData, setLeftEarData] = useState<AudiogramPoint[]>([]);
  const [rightEarData, setRightEarData] = useState<AudiogramPoint[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [testNotes, setTestNotes] = useState('');
  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscillatorRef = useRef<OscillatorNode | null>(null);

  // Manual entry state
  const [manualClient, setManualClient] = useState<Client | null>(null);
  const [manualRightData, setManualRightData] = useState<Record<number, number>>({});
  const [manualLeftData, setManualLeftData] = useState<Record<number, number>>({});
  const [manualNotes, setManualNotes] = useState('');
  const [manualSubmitting, setManualSubmitting] = useState(false);
  const [showManualClientSelect, setShowManualClientSelect] = useState(false);

  // Access check
  const isAuthorized = currentUser?.role === 'audiology_technician' ||
    currentUser?.role === 'super_admin' ||
    currentUser?.role === 'hear_care_assistant' ||
    currentUser?.role === 'program_manager';

  // Load data
  useEffect(() => {
    if (isAuthorized) {
      loadData();
    }
  }, [isAuthorized]);

  const loadData = async () => {
    setLoading(true);
    setStatsLoading(true);

    const today = new Date().toISOString().split('T')[0];

    const [audiogramsRes, clientsRes, appointmentsRes] = await Promise.all([
      supabase
        .from('audiograms')
        .select('*, clients(id, full_name, phone, email, gender, milestone)')
        .order('created_at', { ascending: false })
        .limit(50),
      supabase.from('clients').select('*').order('full_name', { ascending: true }),
      supabase
        .from('appointments')
        .select('*, clients(id, full_name, phone, gender, milestone)')
        .eq('date', today)
        .eq('status', 'scheduled')
        .order('time', { ascending: true }),
    ]);

    if (audiogramsRes.data) {
      // Filter to show tests conducted by this user, or all if super_admin
      const filtered = currentUser?.role === 'super_admin'
        ? audiogramsRes.data
        : audiogramsRes.data.filter(a =>
            a.conducted_by === currentUser?.id ||
            a.conducted_by_name === currentUser?.full_name
          );
      setMyAudiograms(filtered as Audiogram[]);
    }
    if (clientsRes.data) setAllClients(clientsRes.data);
    if (appointmentsRes.data) setTodayAppointments(appointmentsRes.data);

    setLoading(false);
    setStatsLoading(false);
  };

  // Audio playback
  const playTone = useCallback((frequency: number, dbLevel: number) => {
    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      const ctx = audioCtxRef.current;
      if (oscillatorRef.current) {
        try { oscillatorRef.current.stop(); } catch {}
      }
      const oscillator = ctx.createOscillator();
      const gainNode = ctx.createGain();
      oscillator.type = conductionType === 'bone' ? 'triangle' : 'sine';
      oscillator.frequency.value = frequency;
      const gain = Math.pow(10, (dbLevel - 80) / 20) * 0.5;
      gainNode.gain.value = Math.max(0.001, Math.min(gain, 1));
      const panner = ctx.createStereoPanner();
      panner.pan.value = currentEar === 'left' ? -1 : 1;
      oscillator.connect(gainNode);
      gainNode.connect(panner);
      panner.connect(ctx.destination);
      oscillator.start();
      oscillatorRef.current = oscillator;
      setIsPlaying(true);
      setTimeout(() => {
        try { oscillator.stop(); } catch {}
        setIsPlaying(false);
      }, 2000);
    } catch (err) {
      console.error('Audio error:', err);
    }
  }, [currentEar, conductionType]);

  const stopTone = () => {
    if (oscillatorRef.current) {
      try { oscillatorRef.current.stop(); } catch {}
      setIsPlaying(false);
    }
  };

  // Record threshold at current frequency
  const recordThreshold = () => {
    stopTone();
    const point: AudiogramPoint = {
      frequency: FREQUENCIES[currentFreqIdx],
      decibel: currentDbLevel,
    };
    if (currentEar === 'right') {
      setRightEarData(prev => {
        const filtered = prev.filter(p => p.frequency !== point.frequency);
        return [...filtered, point].sort((a, b) => a.frequency - b.frequency);
      });
    } else {
      setLeftEarData(prev => {
        const filtered = prev.filter(p => p.frequency !== point.frequency);
        return [...filtered, point].sort((a, b) => a.frequency - b.frequency);
      });
    }
    // Auto-advance to next frequency
    if (currentFreqIdx < FREQUENCIES.length - 1) {
      setCurrentFreqIdx(prev => prev + 1);
      setCurrentDbLevel(30);
    } else if (currentEar === 'right') {
      setCurrentEar('left');
      setCurrentFreqIdx(0);
      setCurrentDbLevel(30);
      toast({ title: 'Right Ear Complete', description: 'Now testing left ear.' });
    } else {
      setPhase('results');
    }
  };

  const increaseDb = () => {
    const idx = DB_LEVELS.indexOf(currentDbLevel);
    if (idx < DB_LEVELS.length - 1) setCurrentDbLevel(DB_LEVELS[idx + 1]);
  };

  const decreaseDb = () => {
    const idx = DB_LEVELS.indexOf(currentDbLevel);
    if (idx > 0) setCurrentDbLevel(DB_LEVELS[idx - 1]);
  };

  const noResponse = () => {
    stopTone();
    increaseDb();
  };

  const startTest = (client: Client) => {
    setSelectedClient(client);
    setPhase('testing');
    setCurrentEar('right');
    setCurrentFreqIdx(0);
    setCurrentDbLevel(30);
    setLeftEarData([]);
    setRightEarData([]);
    setTestNotes('');
    setConductionType('air');
  };

  const resetTest = () => {
    setPhase('idle');
    setSelectedClient(null);
    setCurrentEar('right');
    setCurrentFreqIdx(0);
    setCurrentDbLevel(30);
    setLeftEarData([]);
    setRightEarData([]);
    setTestNotes('');
  };

  // Submit audiogram
  const submitResults = async () => {
    if (!currentUser || !selectedClient) return;
    setSubmitting(true);

    try {
      const deviceInfo = `Workstation - ${navigator.userAgent.includes('Chrome') ? 'Chrome' : navigator.userAgent.includes('Firefox') ? 'Firefox' : 'Browser'} - ${new Date().toLocaleString()}`;

      const { error } = await supabase.from('audiograms').insert({
        client_id: selectedClient.id,
        test_type: 'staff_assisted',
        left_ear_data: leftEarData,
        right_ear_data: rightEarData,
        notes: `Professional audiometry conducted by ${currentUser.full_name} (Audiology Technician). Conduction: ${conductionType}. ${testNotes}`.trim(),
        status: 'pending',
        conducted_by: currentUser.id,
        conducted_by_name: currentUser.full_name,
        device_info: deviceInfo,
      });

      if (error) throw error;

      // Notify reviewers
      const { data: kingstonUser } = await supabase
        .from('users')
        .select('id')
        .eq('email', 'kkatebe@hotmail.com')
        .single();

      if (kingstonUser) {
        await supabase.from('notifications').insert({
          user_id: kingstonUser.id,
          title: 'New Professional Audiogram',
          message: `${currentUser.full_name} has completed a professional audiometry test for ${selectedClient.full_name}. Please review and approve.`,
          type: 'audiogram_review',
          is_read: false,
        });
      }

      const { data: admins } = await supabase
        .from('users')
        .select('id')
        .eq('role', 'super_admin')
        .neq('email', 'kkatebe@hotmail.com');

      if (admins) {
        for (const admin of admins) {
          await supabase.from('notifications').insert({
            user_id: admin.id,
            title: 'Audiogram Pending Review',
            message: `Professional audiometry for ${selectedClient.full_name} by ${currentUser.full_name} is ready for review.`,
            type: 'audiogram_review',
            is_read: false,
          });
        }
      }

      toast({
        title: 'Audiogram Submitted',
        description: `Results for ${selectedClient.full_name} sent for review & approval.`,
      });

      resetTest();
      loadData();
      refreshData();
    } catch (err) {
      console.error('Submit error:', err);
      toast({ title: 'Error', description: 'Could not save audiogram.', variant: 'destructive' });
    }
    setSubmitting(false);
  };

  // Submit manual entry
  const submitManualEntry = async () => {
    if (!currentUser || !manualClient) return;

    const rightData: AudiogramPoint[] = FREQUENCIES
      .filter(f => manualRightData[f] !== undefined && manualRightData[f] !== null)
      .map(f => ({ frequency: f, decibel: manualRightData[f] }));

    const leftData: AudiogramPoint[] = FREQUENCIES
      .filter(f => manualLeftData[f] !== undefined && manualLeftData[f] !== null)
      .map(f => ({ frequency: f, decibel: manualLeftData[f] }));

    if (rightData.length === 0 && leftData.length === 0) {
      toast({ title: 'No Data', description: 'Please enter at least one threshold value.', variant: 'destructive' });
      return;
    }

    setManualSubmitting(true);

    try {
      const { error } = await supabase.from('audiograms').insert({
        client_id: manualClient.id,
        test_type: 'professional',
        left_ear_data: leftData,
        right_ear_data: rightData,
        notes: `Manual audiogram entry by ${currentUser.full_name}. ${manualNotes}`.trim(),
        status: 'pending',
        conducted_by: currentUser.id,
        conducted_by_name: currentUser.full_name,
        device_info: 'Manual Entry - Physical Audiometer',
      });

      if (error) throw error;

      // Notify reviewers
      const { data: kingstonUser } = await supabase
        .from('users')
        .select('id')
        .eq('email', 'kkatebe@hotmail.com')
        .single();

      if (kingstonUser) {
        await supabase.from('notifications').insert({
          user_id: kingstonUser.id,
          title: 'New Manual Audiogram Entry',
          message: `${currentUser.full_name} has entered audiogram data for ${manualClient.full_name} from a physical audiometer. Please review.`,
          type: 'audiogram_review',
          is_read: false,
        });
      }

      toast({
        title: 'Audiogram Saved',
        description: `Manual entry for ${manualClient.full_name} submitted for review.`,
      });

      setManualClient(null);
      setManualRightData({});
      setManualLeftData({});
      setManualNotes('');
      setShowManualClientSelect(false);
      loadData();
      refreshData();
    } catch (err) {
      console.error('Manual submit error:', err);
      toast({ title: 'Error', description: 'Could not save manual entry.', variant: 'destructive' });
    }
    setManualSubmitting(false);
  };

  // Hearing level helper
  const getHearingLevel = (avgDb: number): { label: string; color: string; bg: string } => {
    if (avgDb <= 20) return { label: 'Normal', color: 'text-green-700', bg: 'bg-green-50' };
    if (avgDb <= 40) return { label: 'Mild Loss', color: 'text-amber-700', bg: 'bg-amber-50' };
    if (avgDb <= 55) return { label: 'Moderate', color: 'text-orange-700', bg: 'bg-orange-50' };
    if (avgDb <= 70) return { label: 'Mod. Severe', color: 'text-red-600', bg: 'bg-red-50' };
    return { label: 'Severe', color: 'text-red-800', bg: 'bg-red-100' };
  };

  // Stats
  const today = new Date().toISOString().split('T')[0];
  const testsToday = myAudiograms.filter(a => a.created_at?.startsWith(today)).length;
  const testsPending = myAudiograms.filter(a => a.status === 'pending').length;
  const testsApproved = myAudiograms.filter(a => a.status === 'approved').length;
  const testsRejected = myAudiograms.filter(a => a.status === 'rejected').length;
  const totalTests = myAudiograms.length;

  const totalSteps = FREQUENCIES.length * 2;
  const currentStep = (currentEar === 'right' ? 0 : FREQUENCIES.length) + currentFreqIdx;
  const progress = phase === 'results' ? 100 : Math.round((currentStep / totalSteps) * 100);

  if (!isAuthorized) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center max-w-md">
          <div className="w-16 h-16 rounded-2xl bg-red-50 flex items-center justify-center mx-auto mb-4">
            <Shield className="w-8 h-8 text-red-500" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 mb-2">Access Restricted</h2>
          <p className="text-slate-500 text-sm">
            The Audiometer Workstation is available to audiology technicians and authorized staff.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* ─── Header ─── */}
      <div className="bg-gradient-to-r from-cyan-600 via-teal-600 to-emerald-700 rounded-2xl p-6 lg:p-8 text-white relative overflow-hidden">
        <div className="absolute top-0 right-0 w-72 h-72 bg-white/5 rounded-full -translate-y-1/3 translate-x-1/4" />
        <div className="absolute bottom-0 left-1/4 w-48 h-48 bg-white/5 rounded-full translate-y-1/2" />
        <div className="absolute top-1/2 right-1/3 w-32 h-32 bg-white/5 rounded-full -translate-y-1/2" />
        <div className="relative z-10">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center flex-shrink-0">
                <Headphones className="w-7 h-7 text-white" />
              </div>
              <div>
                <h1 className="text-2xl lg:text-3xl font-bold">Audiometer Workstation</h1>
                <p className="text-teal-100 text-sm mt-0.5">
                  {currentUser?.full_name} &middot; {currentUser?.title || 'Audiology Technician'}
                </p>
                <p className="text-teal-200 text-xs mt-0.5">
                  {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
                </p>
              </div>
            </div>
            <div className="flex gap-3">
              <button
                onClick={loadData}
                className="flex items-center gap-2 bg-white/20 hover:bg-white/30 backdrop-blur-sm text-white px-4 py-2.5 rounded-xl font-medium transition-colors text-sm"
              >
                <RefreshCw className="w-4 h-4" />
                Refresh
              </button>
              <button
                onClick={() => setActiveView('self-test')}
                className="flex items-center gap-2 bg-white text-teal-700 hover:bg-teal-50 px-4 py-2.5 rounded-xl font-semibold transition-colors text-sm shadow-lg"
              >
                <Volume2 className="w-4 h-4" />
                Quick Self-Test
              </button>
            </div>
          </div>

          {/* Stats Row */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-6">
            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3 border border-white/10">
              <div className="flex items-center gap-2 mb-1">
                <Zap className="w-4 h-4 text-yellow-300" />
                <span className="text-xs text-white/70">Today</span>
              </div>
              <p className="text-2xl font-bold text-white">{testsToday}</p>
            </div>
            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3 border border-white/10">
              <div className="flex items-center gap-2 mb-1">
                <Clock className="w-4 h-4 text-amber-300" />
                <span className="text-xs text-white/70">Pending</span>
              </div>
              <p className="text-2xl font-bold text-white">{testsPending}</p>
            </div>
            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3 border border-white/10">
              <div className="flex items-center gap-2 mb-1">
                <CheckCircle2 className="w-4 h-4 text-green-300" />
                <span className="text-xs text-white/70">Approved</span>
              </div>
              <p className="text-2xl font-bold text-white">{testsApproved}</p>
            </div>
            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3 border border-white/10">
              <div className="flex items-center gap-2 mb-1">
                <XCircle className="w-4 h-4 text-red-300" />
                <span className="text-xs text-white/70">Rejected</span>
              </div>
              <p className="text-2xl font-bold text-white">{testsRejected}</p>
            </div>
            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3 border border-white/10">
              <div className="flex items-center gap-2 mb-1">
                <BarChart3 className="w-4 h-4 text-cyan-300" />
                <span className="text-xs text-white/70">Total</span>
              </div>
              <p className="text-2xl font-bold text-white">{totalTests}</p>
            </div>
          </div>
        </div>
      </div>

      {/* ─── Tab Navigation ─── */}
      <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit overflow-x-auto">
        {([
          { id: 'audiometer' as WorkstationTab, label: 'Audiometer', icon: <Headphones className="w-4 h-4" /> },
          { id: 'manual-entry' as WorkstationTab, label: 'Manual Entry', icon: <PenTool className="w-4 h-4" /> },
          { id: 'my-tests' as WorkstationTab, label: 'My Tests', icon: <ListChecks className="w-4 h-4" /> },
          { id: 'queue' as WorkstationTab, label: 'Client Queue', icon: <Users className="w-4 h-4" /> },
        ]).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-white text-teal-700 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {tab.icon}
            {tab.label}
            {tab.id === 'queue' && todayAppointments.length > 0 && (
              <span className="bg-teal-500 text-white text-[10px] font-bold min-w-[18px] h-[18px] flex items-center justify-center rounded-full">
                {todayAppointments.length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ─── AUDIOMETER TAB ─── */}
      {activeTab === 'audiometer' && (
        <div className="space-y-6">
          {phase === 'idle' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Start Test Card */}
              <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-12 h-12 rounded-xl bg-teal-50 flex items-center justify-center">
                    <Headphones className="w-6 h-6 text-teal-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">Professional Audiometer</h3>
                    <p className="text-sm text-slate-500">Conduct a hearing test with precise frequency and dB controls</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                  <div className="bg-gradient-to-br from-teal-50 to-cyan-50 rounded-xl p-4 border border-teal-100">
                    <div className="flex items-center gap-2 mb-2">
                      <Sliders className="w-4 h-4 text-teal-600" />
                      <h4 className="text-sm font-bold text-teal-800">Precision Controls</h4>
                    </div>
                    <p className="text-xs text-teal-600">5 dB step increments, 250-8000 Hz range, air & bone conduction modes</p>
                  </div>
                  <div className="bg-gradient-to-br from-purple-50 to-violet-50 rounded-xl p-4 border border-purple-100">
                    <div className="flex items-center gap-2 mb-2">
                      <BarChart3 className="w-4 h-4 text-purple-600" />
                      <h4 className="text-sm font-bold text-purple-800">Real-time Chart</h4>
                    </div>
                    <p className="text-xs text-purple-600">Live audiogram updates as you record thresholds for each frequency</p>
                  </div>
                </div>

                <button
                  onClick={() => setPhase('client-select')}
                  className="w-full flex items-center justify-center gap-3 bg-gradient-to-r from-teal-600 to-teal-700 hover:from-teal-700 hover:to-teal-800 text-white px-6 py-4 rounded-xl font-semibold transition-all shadow-lg text-lg"
                >
                  <Play className="w-6 h-6" />
                  Start New Audiometry Test
                </button>
              </div>

              {/* Quick Stats */}
              <div className="space-y-4">
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                  <h4 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
                    <Activity className="w-4 h-4 text-teal-600" />
                    Today's Activity
                  </h4>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-600">Tests Conducted</span>
                      <span className="text-lg font-bold text-teal-700">{testsToday}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-600">Awaiting Review</span>
                      <span className="text-lg font-bold text-amber-600">{testsPending}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-600">Clients in Queue</span>
                      <span className="text-lg font-bold text-blue-600">{todayAppointments.length}</span>
                    </div>
                  </div>
                </div>

                {/* Recent Tests */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                  <h4 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-slate-500" />
                    Recent Tests
                  </h4>
                  {myAudiograms.slice(0, 4).map((a) => (
                    <div key={a.id} className="flex items-center justify-between py-2 border-b border-slate-50 last:border-0">
                      <div>
                        <p className="text-sm font-medium text-slate-900">{a.clients?.full_name || 'Client'}</p>
                        <p className="text-[10px] text-slate-400">
                          {new Date(a.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                        </p>
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        a.status === 'approved' ? 'bg-green-100 text-green-700' :
                        a.status === 'rejected' ? 'bg-red-100 text-red-700' :
                        'bg-amber-100 text-amber-700'
                      }`}>
                        {a.status}
                      </span>
                    </div>
                  ))}
                  {myAudiograms.length === 0 && (
                    <p className="text-xs text-slate-400 text-center py-4">No tests conducted yet</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Client Selection */}
          {phase === 'client-select' && (
            <ClientSelector
              onSelectClient={(client) => startTest(client)}
              onBack={() => setPhase('idle')}
            />
          )}

          {/* ─── TESTING PHASE ─── */}
          {phase === 'testing' && selectedClient && (
            <div className="space-y-4">
              {/* Client Banner */}
              <div className="bg-gradient-to-r from-teal-50 to-cyan-50 rounded-xl p-4 border border-teal-200">
                <div className="flex items-center gap-4">
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center text-white font-bold ${
                    selectedClient.gender === 'Female' ? 'bg-pink-500' : selectedClient.gender === 'Male' ? 'bg-blue-500' : 'bg-slate-500'
                  }`}>
                    {selectedClient.full_name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                  </div>
                  <div className="flex-1">
                    <p className="font-bold text-teal-900">{selectedClient.full_name}</p>
                    <div className="flex items-center gap-3 text-xs text-teal-600 mt-0.5">
                      {selectedClient.gender && <span>{selectedClient.gender}</span>}
                      {selectedClient.phone && <span>{selectedClient.phone}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold bg-teal-200 text-teal-800 px-2.5 py-1 rounded-full">
                      PROFESSIONAL AUDIOMETRY
                    </span>
                    <button onClick={resetTest} className="text-slate-400 hover:text-red-500 transition-colors">
                      <XCircle className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Progress */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-slate-700">
                    {currentEar === 'right' ? 'Right Ear' : 'Left Ear'} — {FREQ_LABELS[currentFreqIdx]}
                  </span>
                  <span className="text-sm font-bold text-teal-600">{progress}%</span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-3">
                  <div
                    className="h-3 rounded-full transition-all duration-500 bg-gradient-to-r from-teal-500 to-teal-600"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Control Panel */}
                <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                      <Sliders className="w-5 h-5 text-teal-600" />
                      Audiometer Controls
                    </h3>
                    {/* Conduction Type Toggle */}
                    <div className="flex gap-1 bg-slate-100 rounded-lg p-1">
                      <button
                        onClick={() => setConductionType('air')}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                          conductionType === 'air' ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-500'
                        }`}
                      >
                        Air Conduction
                      </button>
                      <button
                        onClick={() => setConductionType('bone')}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                          conductionType === 'bone' ? 'bg-white text-purple-700 shadow-sm' : 'text-slate-500'
                        }`}
                      >
                        Bone Conduction
                      </button>
                    </div>
                  </div>

                  {/* Ear Selector */}
                  <div className="flex gap-3 mb-6">
                    <button
                      onClick={() => { setCurrentEar('right'); setCurrentFreqIdx(0); setCurrentDbLevel(30); }}
                      className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-semibold transition-all ${
                        currentEar === 'right'
                          ? 'bg-blue-100 text-blue-700 border-2 border-blue-300'
                          : 'bg-slate-50 text-slate-500 border-2 border-transparent hover:border-slate-200'
                      }`}
                    >
                      <Ear className="w-5 h-5" />
                      Right Ear (O)
                      {rightEarData.length > 0 && (
                        <span className="text-[10px] bg-blue-200 text-blue-800 px-1.5 py-0.5 rounded-full">{rightEarData.length}/{FREQUENCIES.length}</span>
                      )}
                    </button>
                    <button
                      onClick={() => { setCurrentEar('left'); setCurrentFreqIdx(0); setCurrentDbLevel(30); }}
                      className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-semibold transition-all ${
                        currentEar === 'left'
                          ? 'bg-purple-100 text-purple-700 border-2 border-purple-300'
                          : 'bg-slate-50 text-slate-500 border-2 border-transparent hover:border-slate-200'
                      }`}
                    >
                      <Ear className="w-5 h-5" />
                      Left Ear (X)
                      {leftEarData.length > 0 && (
                        <span className="text-[10px] bg-purple-200 text-purple-800 px-1.5 py-0.5 rounded-full">{leftEarData.length}/{FREQUENCIES.length}</span>
                      )}
                    </button>
                  </div>

                  {/* Frequency Selector */}
                  <div className="mb-6">
                    <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 block">Frequency</label>
                    <div className="flex gap-2">
                      {FREQUENCIES.map((f, i) => {
                        const hasData = currentEar === 'right'
                          ? rightEarData.some(p => p.frequency === f)
                          : leftEarData.some(p => p.frequency === f);
                        return (
                          <button
                            key={f}
                            onClick={() => { setCurrentFreqIdx(i); setCurrentDbLevel(30); }}
                            className={`flex-1 py-3 rounded-xl text-sm font-semibold transition-all relative ${
                              currentFreqIdx === i
                                ? 'bg-teal-600 text-white shadow-lg'
                                : hasData
                                ? 'bg-teal-50 text-teal-700 border border-teal-200'
                                : 'bg-slate-50 text-slate-600 border border-slate-200 hover:border-teal-300'
                            }`}
                          >
                            {f >= 1000 ? `${f / 1000}k` : f}
                            {hasData && currentFreqIdx !== i && (
                              <span className="absolute -top-1 -right-1 w-3 h-3 bg-teal-500 rounded-full border-2 border-white" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* dB Level Control */}
                  <div className="mb-6">
                    <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 block">
                      Intensity Level: <span className="text-teal-700 text-lg">{currentDbLevel} dB HL</span>
                    </label>
                    <div className="flex items-center gap-4">
                      <button
                        onClick={decreaseDb}
                        className="w-12 h-12 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 font-bold text-xl transition-colors"
                      >
                        -
                      </button>
                      <div className="flex-1">
                        <input
                          type="range"
                          min={0}
                          max={90}
                          step={5}
                          value={currentDbLevel}
                          onChange={(e) => setCurrentDbLevel(parseInt(e.target.value))}
                          className="w-full h-3 bg-slate-200 rounded-full appearance-none cursor-pointer accent-teal-600"
                        />
                        <div className="flex justify-between text-[9px] text-slate-400 mt-1 px-1">
                          <span>0</span><span>20</span><span>40</span><span>60</span><span>80</span><span>90</span>
                        </div>
                      </div>
                      <button
                        onClick={increaseDb}
                        className="w-12 h-12 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 font-bold text-xl transition-colors"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="grid grid-cols-3 gap-3">
                    <button
                      onClick={() => playTone(FREQUENCIES[currentFreqIdx], currentDbLevel)}
                      disabled={isPlaying}
                      className={`flex flex-col items-center justify-center gap-2 py-4 rounded-xl font-semibold transition-all ${
                        isPlaying
                          ? 'bg-teal-100 text-teal-700 ring-4 ring-teal-200 animate-pulse'
                          : 'bg-teal-600 hover:bg-teal-700 text-white shadow-lg'
                      }`}
                    >
                      {isPlaying ? <Volume2 className="w-6 h-6" /> : <Play className="w-6 h-6" />}
                      <span className="text-xs">{isPlaying ? 'Playing...' : 'Play Tone'}</span>
                    </button>
                    <button
                      onClick={recordThreshold}
                      className="flex flex-col items-center justify-center gap-2 py-4 rounded-xl font-semibold bg-green-600 hover:bg-green-700 text-white shadow-lg transition-all"
                    >
                      <CheckCircle2 className="w-6 h-6" />
                      <span className="text-xs">Response (Heard)</span>
                    </button>
                    <button
                      onClick={noResponse}
                      className="flex flex-col items-center justify-center gap-2 py-4 rounded-xl font-semibold bg-red-500 hover:bg-red-600 text-white shadow-lg transition-all"
                    >
                      <VolumeX className="w-6 h-6" />
                      <span className="text-xs">No Response</span>
                    </button>
                  </div>

                  <p className="text-xs text-slate-400 text-center mt-3">
                    Play tone → observe client → mark Response or No Response → auto-advance
                  </p>
                </div>

                {/* Live Audiogram Chart */}
                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                  <h4 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-teal-600" />
                    Live Audiogram
                  </h4>
                  <LiveAudiogramChart
                    rightEarData={rightEarData}
                    leftEarData={leftEarData}
                    currentFreq={FREQUENCIES[currentFreqIdx]}
                    currentDb={currentDbLevel}
                    currentEar={currentEar}
                  />
                  {/* Threshold Table */}
                  <div className="mt-3">
                    <table className="w-full text-[10px]">
                      <thead>
                        <tr className="text-slate-400">
                          <th className="text-left py-1">Hz</th>
                          {FREQUENCIES.map(f => (
                            <th key={f} className="text-center py-1">{f >= 1000 ? `${f/1000}k` : f}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="text-blue-600 font-medium">
                          <td className="py-1">R</td>
                          {FREQUENCIES.map(f => {
                            const p = rightEarData.find(d => d.frequency === f);
                            return <td key={f} className="text-center py-1">{p ? `${p.decibel}` : '-'}</td>;
                          })}
                        </tr>
                        <tr className="text-purple-600 font-medium">
                          <td className="py-1">L</td>
                          {FREQUENCIES.map(f => {
                            const p = leftEarData.find(d => d.frequency === f);
                            return <td key={f} className="text-center py-1">{p ? `${p.decibel}` : '-'}</td>;
                          })}
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ─── RESULTS PHASE ─── */}
          {phase === 'results' && selectedClient && (
            <ResultsPanel
              client={selectedClient}
              rightEarData={rightEarData}
              leftEarData={leftEarData}
              conductionType={conductionType}
              testNotes={testNotes}
              setTestNotes={setTestNotes}
              currentUser={currentUser}
              getHearingLevel={getHearingLevel}
              onSubmit={submitResults}
              onRetake={() => startTest(selectedClient)}
              onReset={resetTest}
              submitting={submitting}
            />
          )}
        </div>
      )}

      {/* ─── MANUAL ENTRY TAB ─── */}
      {activeTab === 'manual-entry' && (
        <div className="space-y-6">
          {!manualClient && !showManualClientSelect && (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm text-center">
              <div className="w-16 h-16 rounded-2xl bg-purple-50 flex items-center justify-center mx-auto mb-4">
                <PenTool className="w-8 h-8 text-purple-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-2">Manual Audiogram Entry</h3>
              <p className="text-slate-500 text-sm mb-6 max-w-md mx-auto">
                Enter audiogram data from a physical audiometer. Select a client, then input the dB threshold values for each frequency.
              </p>
              <button
                onClick={() => setShowManualClientSelect(true)}
                className="flex items-center gap-2 bg-purple-600 hover:bg-purple-700 text-white px-6 py-3 rounded-xl font-semibold transition-colors mx-auto"
              >
                <Users className="w-5 h-5" />
                Select Client
              </button>
            </div>
          )}

          {showManualClientSelect && !manualClient && (
            <ClientSelector
              onSelectClient={(client) => { setManualClient(client); setShowManualClientSelect(false); }}
              onBack={() => setShowManualClientSelect(false)}
            />
          )}

          {manualClient && (
            <div className="space-y-4">
              {/* Client Banner */}
              <div className="bg-gradient-to-r from-purple-50 to-violet-50 rounded-xl p-4 border border-purple-200">
                <div className="flex items-center gap-4">
                  <div className={`w-11 h-11 rounded-full flex items-center justify-center text-white font-bold text-sm ${
                    manualClient.gender === 'Female' ? 'bg-pink-500' : manualClient.gender === 'Male' ? 'bg-blue-500' : 'bg-slate-500'
                  }`}>
                    {manualClient.full_name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                  </div>
                  <div className="flex-1">
                    <p className="font-bold text-purple-900">{manualClient.full_name}</p>
                    <p className="text-xs text-purple-600">Manual audiogram data entry</p>
                  </div>
                  <button
                    onClick={() => { setManualClient(null); setManualRightData({}); setManualLeftData({}); setManualNotes(''); }}
                    className="text-slate-400 hover:text-red-500"
                  >
                    <XCircle className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Data Entry Grid */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                <h4 className="text-sm font-bold text-slate-700 mb-4 flex items-center gap-2">
                  <Gauge className="w-4 h-4 text-purple-600" />
                  Enter Threshold Values (dB HL)
                </h4>

                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr>
                        <th className="text-left text-xs font-semibold text-slate-500 uppercase px-2 py-2 w-24">Ear</th>
                        {FREQUENCIES.map(f => (
                          <th key={f} className="text-center text-xs font-semibold text-slate-500 uppercase px-2 py-2">
                            {f >= 1000 ? `${f/1000}k` : f} Hz
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="px-2 py-2">
                          <span className="text-sm font-bold text-blue-600 flex items-center gap-1">
                            <Ear className="w-4 h-4" /> Right
                          </span>
                        </td>
                        {FREQUENCIES.map(f => (
                          <td key={f} className="px-1 py-2">
                            <input
                              type="number"
                              min={-10}
                              max={120}
                              step={5}
                              value={manualRightData[f] ?? ''}
                              onChange={(e) => setManualRightData(prev => ({
                                ...prev,
                                [f]: e.target.value ? parseInt(e.target.value) : undefined as any,
                              }))}
                              placeholder="dB"
                              className="w-full text-center px-1 py-2 rounded-lg border border-blue-200 text-sm font-medium focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                            />
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="px-2 py-2">
                          <span className="text-sm font-bold text-purple-600 flex items-center gap-1">
                            <Ear className="w-4 h-4" /> Left
                          </span>
                        </td>
                        {FREQUENCIES.map(f => (
                          <td key={f} className="px-1 py-2">
                            <input
                              type="number"
                              min={-10}
                              max={120}
                              step={5}
                              value={manualLeftData[f] ?? ''}
                              onChange={(e) => setManualLeftData(prev => ({
                                ...prev,
                                [f]: e.target.value ? parseInt(e.target.value) : undefined as any,
                              }))}
                              placeholder="dB"
                              className="w-full text-center px-1 py-2 rounded-lg border border-purple-200 text-sm font-medium focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none"
                            />
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Preview Chart */}
                {(Object.keys(manualRightData).length > 0 || Object.keys(manualLeftData).length > 0) && (
                  <div className="mt-4">
                    <LiveAudiogramChart
                      rightEarData={FREQUENCIES.filter(f => manualRightData[f] !== undefined).map(f => ({ frequency: f, decibel: manualRightData[f] }))}
                      leftEarData={FREQUENCIES.filter(f => manualLeftData[f] !== undefined).map(f => ({ frequency: f, decibel: manualLeftData[f] }))}
                    />
                  </div>
                )}

                {/* Notes */}
                <div className="mt-4">
                  <label className="text-sm font-medium text-slate-700 mb-1 block">Notes</label>
                  <textarea
                    value={manualNotes}
                    onChange={(e) => setManualNotes(e.target.value)}
                    placeholder="Equipment used, test conditions, observations..."
                    rows={3}
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent resize-none"
                  />
                </div>

                {/* Submit */}
                <div className="flex gap-3 mt-4">
                  <button
                    onClick={submitManualEntry}
                    disabled={manualSubmitting}
                    className="flex items-center gap-2 bg-purple-600 hover:bg-purple-700 text-white px-6 py-3 rounded-xl font-semibold transition-colors disabled:opacity-50"
                  >
                    {manualSubmitting ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <Send className="w-5 h-5" />
                    )}
                    Submit for Review
                  </button>
                  <button
                    onClick={() => { setManualClient(null); setManualRightData({}); setManualLeftData({}); setManualNotes(''); }}
                    className="px-5 py-3 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ─── MY TESTS TAB ─── */}
      {activeTab === 'my-tests' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <ListChecks className="w-5 h-5 text-teal-600" />
                My Conducted Tests
              </h3>
              <span className="text-sm text-slate-500">{myAudiograms.length} total</span>
            </div>

            {myAudiograms.length === 0 ? (
              <div className="text-center py-12">
                <BarChart3 className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <p className="text-slate-500 font-medium">No tests conducted yet</p>
                <p className="text-sm text-slate-400 mt-1">Start a test from the Audiometer tab</p>
              </div>
            ) : (
              <div className="space-y-3">
                {myAudiograms.map((a) => {
                  const avgR = a.right_ear_data?.length > 0
                    ? Math.round(a.right_ear_data.reduce((s, p) => s + p.decibel, 0) / a.right_ear_data.length)
                    : 0;
                  const avgL = a.left_ear_data?.length > 0
                    ? Math.round(a.left_ear_data.reduce((s, p) => s + p.decibel, 0) / a.left_ear_data.length)
                    : 0;
                  const rLevel = getHearingLevel(avgR);
                  const lLevel = getHearingLevel(avgL);

                  return (
                    <div key={a.id} className="flex items-center gap-4 p-4 rounded-xl border border-slate-100 hover:border-slate-200 transition-colors bg-slate-50/50">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-xs flex-shrink-0 ${
                        a.clients?.gender === 'Female' ? 'bg-pink-500' : a.clients?.gender === 'Male' ? 'bg-blue-500' : 'bg-slate-500'
                      }`}>
                        {a.clients?.full_name?.split(' ').map(n => n[0]).join('').slice(0, 2) || '??'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-semibold text-slate-900">{a.clients?.full_name || 'Unknown'}</p>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            a.test_type === 'staff_assisted' ? 'bg-teal-100 text-teal-700' :
                            a.test_type === 'professional' ? 'bg-indigo-100 text-indigo-700' :
                            'bg-violet-100 text-violet-700'
                          }`}>
                            {a.test_type === 'staff_assisted' ? 'Assisted' : a.test_type === 'professional' ? 'Manual' : a.test_type.replace('_', ' ')}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-slate-500 mt-0.5">
                          <span>{new Date(a.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                          <span className={rLevel.color}>R: {avgR}dB</span>
                          <span className={lLevel.color}>L: {avgL}dB</span>
                        </div>
                      </div>
                      <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full flex-shrink-0 ${
                        a.status === 'approved' ? 'bg-green-100 text-green-700' :
                        a.status === 'rejected' ? 'bg-red-100 text-red-700' :
                        'bg-amber-100 text-amber-700'
                      }`}>
                        {a.status.toUpperCase()}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ─── CLIENT QUEUE TAB ─── */}
      {activeTab === 'queue' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Users className="w-5 h-5 text-teal-600" />
                Today's Client Queue
              </h3>
              <span className="text-sm text-slate-500">
                {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
              </span>
            </div>

            {todayAppointments.length === 0 ? (
              <div className="text-center py-12">
                <Calendar className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <p className="text-slate-500 font-medium">No appointments scheduled for today</p>
                <p className="text-sm text-slate-400 mt-1">Clients will appear here when appointments are booked</p>
              </div>
            ) : (
              <div className="space-y-3">
                {todayAppointments.map((appt: any) => (
                  <div key={appt.id} className="flex items-center gap-4 p-4 rounded-xl border border-slate-100 hover:border-teal-200 transition-colors bg-slate-50/50">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-xs flex-shrink-0 ${
                      appt.clients?.gender === 'Female' ? 'bg-pink-500' : appt.clients?.gender === 'Male' ? 'bg-blue-500' : 'bg-slate-500'
                    }`}>
                      {appt.clients?.full_name?.split(' ').map((n: string) => n[0]).join('').slice(0, 2) || '??'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-900">{appt.clients?.full_name || 'Unknown'}</p>
                      <div className="flex items-center gap-3 text-xs text-slate-500 mt-0.5">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {appt.time}
                        </span>
                        <span>{appt.type || 'Audiometry'}</span>
                        {appt.clients?.phone && <span>{appt.clients.phone}</span>}
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        if (appt.clients) {
                          setActiveTab('audiometer');
                          startTest(appt.clients as Client);
                        }
                      }}
                      className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 rounded-xl font-medium transition-colors text-sm"
                    >
                      <Play className="w-4 h-4" />
                      Test
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* All Clients Quick Access */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <h4 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
              <Search className="w-4 h-4 text-slate-500" />
              Quick Client Lookup
            </h4>
            <p className="text-xs text-slate-500 mb-3">
              Need to test a walk-in client? Use the Audiometer tab to select or register a client.
            </p>
            <button
              onClick={() => { setActiveTab('audiometer'); setPhase('client-select'); }}
              className="flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2.5 rounded-xl font-medium transition-colors text-sm"
            >
              <Plus className="w-4 h-4" />
              Select or Register Client
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

// ─── Live Audiogram Chart Component ───
const LiveAudiogramChart: React.FC<{
  rightEarData: AudiogramPoint[];
  leftEarData: AudiogramPoint[];
  currentFreq?: number;
  currentDb?: number;
  currentEar?: EarSide;
}> = ({ rightEarData, leftEarData, currentFreq, currentDb, currentEar }) => {
  const DB_CHART = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90];
  const chartH = 200;
  const chartW = 520;
  const padL = 50;
  const padT = 15;
  const padB = 25;
  const usableH = chartH - padT - padB;
  const usableW = chartW - padL - 10;

  const getX = (freq: number) => {
    const idx = FREQUENCIES.indexOf(freq);
    if (idx < 0) return padL;
    return padL + (idx / (FREQUENCIES.length - 1)) * usableW;
  };

  const getY = (db: number) => {
    return padT + (db / 90) * usableH;
  };

  return (
    <div className="relative" style={{ height: `${chartH + 10}px` }}>
      <svg viewBox={`0 0 ${chartW} ${chartH + 10}`} className="w-full h-full">
        {/* Normal hearing zone */}
        <rect x={padL} y={padT} width={usableW} height={getY(25) - padT} fill="#dcfce7" opacity="0.4" />
        <text x={padL + 3} y={getY(12)} fontSize="7" fill="#86efac">Normal</text>

        {/* Mild zone */}
        <rect x={padL} y={getY(25)} width={usableW} height={getY(40) - getY(25)} fill="#fef9c3" opacity="0.3" />

        {/* Grid */}
        {DB_CHART.map((db) => (
          <g key={db}>
            <line x1={padL} y1={getY(db)} x2={padL + usableW} y2={getY(db)} stroke="#e2e8f0" strokeWidth="0.5" />
            <text x={padL - 5} y={getY(db) + 3} textAnchor="end" fontSize="8" fill="#94a3b8">{db}</text>
          </g>
        ))}
        {FREQUENCIES.map((f) => (
          <g key={f}>
            <line x1={getX(f)} y1={padT} x2={getX(f)} y2={padT + usableH} stroke="#e2e8f0" strokeWidth="0.5" />
            <text x={getX(f)} y={chartH + 5} textAnchor="middle" fontSize="8" fill="#94a3b8">
              {f >= 1000 ? `${f/1000}k` : f}
            </text>
          </g>
        ))}

        {/* Current position indicator */}
        {currentFreq !== undefined && currentDb !== undefined && (
          <g>
            <line x1={getX(currentFreq)} y1={padT} x2={getX(currentFreq)} y2={padT + usableH} stroke={currentEar === 'left' ? '#9333ea' : '#3b82f6'} strokeWidth="1" strokeDasharray="3,3" opacity="0.5" />
            <line x1={padL} y1={getY(currentDb)} x2={padL + usableW} y2={getY(currentDb)} stroke="#f59e0b" strokeWidth="1" strokeDasharray="3,3" opacity="0.5" />
          </g>
        )}

        {/* Right ear line */}
        {rightEarData.length > 1 && (
          <polyline
            points={rightEarData.map(p => `${getX(p.frequency)},${getY(p.decibel)}`).join(' ')}
            fill="none" stroke="#3b82f6" strokeWidth="2"
          />
        )}
        {rightEarData.map((p, i) => (
          <circle key={`r-${i}`} cx={getX(p.frequency)} cy={getY(p.decibel)} r="5" fill="#3b82f6" stroke="white" strokeWidth="2" />
        ))}

        {/* Left ear line */}
        {leftEarData.length > 1 && (
          <polyline
            points={leftEarData.map(p => `${getX(p.frequency)},${getY(p.decibel)}`).join(' ')}
            fill="none" stroke="#9333ea" strokeWidth="2" strokeDasharray="5,3"
          />
        )}
        {leftEarData.map((p, i) => (
          <g key={`l-${i}`}>
            <line x1={getX(p.frequency) - 4} y1={getY(p.decibel) - 4} x2={getX(p.frequency) + 4} y2={getY(p.decibel) + 4} stroke="#9333ea" strokeWidth="2" />
            <line x1={getX(p.frequency) + 4} y1={getY(p.decibel) - 4} x2={getX(p.frequency) - 4} y2={getY(p.decibel) + 4} stroke="#9333ea" strokeWidth="2" />
          </g>
        ))}
      </svg>
      <div className="flex items-center justify-center gap-4 mt-1">
        <div className="flex items-center gap-1.5">
          <div className="w-2.5 h-2.5 rounded-full bg-blue-500" />
          <span className="text-[10px] text-slate-500">Right (O)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-2.5 h-2.5 rounded-full bg-purple-500" />
          <span className="text-[10px] text-slate-500">Left (X)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-2.5 h-1 bg-green-300 rounded" />
          <span className="text-[10px] text-slate-500">Normal</span>
        </div>
      </div>
    </div>
  );
};

// ─── Results Panel Component ───
const ResultsPanel: React.FC<{
  client: Client;
  rightEarData: AudiogramPoint[];
  leftEarData: AudiogramPoint[];
  conductionType: ConductionType;
  testNotes: string;
  setTestNotes: (v: string) => void;
  currentUser: any;
  getHearingLevel: (db: number) => { label: string; color: string; bg: string };
  onSubmit: () => void;
  onRetake: () => void;
  onReset: () => void;
  submitting: boolean;
}> = ({ client, rightEarData, leftEarData, conductionType, testNotes, setTestNotes, currentUser, getHearingLevel, onSubmit, onRetake, onReset, submitting }) => {
  const avgRight = rightEarData.length > 0
    ? Math.round(rightEarData.reduce((s, p) => s + p.decibel, 0) / rightEarData.length)
    : 0;
  const avgLeft = leftEarData.length > 0
    ? Math.round(leftEarData.reduce((s, p) => s + p.decibel, 0) / leftEarData.length)
    : 0;
  const rightLevel = getHearingLevel(avgRight);
  const leftLevel = getHearingLevel(avgLeft);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <h3 className="text-xl font-bold text-slate-900 mb-2 text-center">
          Audiometry Results — {client.full_name}
        </h3>
        <div className="flex items-center justify-center gap-3 mb-6">
          <span className="text-xs font-bold bg-teal-100 text-teal-700 px-3 py-1.5 rounded-full flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5" />
            Professional Audiometry
          </span>
          <span className="text-xs text-slate-500">
            By {currentUser?.full_name} &middot; {conductionType === 'air' ? 'Air Conduction' : 'Bone Conduction'}
          </span>
        </div>

        {/* Hearing Summary */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <div className={`rounded-xl p-5 border ${rightLevel.bg} border-blue-200`}>
            <div className="flex items-center gap-2 mb-2">
              <Ear className="w-5 h-5 text-blue-600" />
              <h4 className="font-bold text-blue-800">Right Ear</h4>
            </div>
            <p className={`text-2xl font-bold ${rightLevel.color}`}>{rightLevel.label}</p>
            <p className="text-sm text-slate-600 mt-1">Average: {avgRight} dB HL</p>
          </div>
          <div className={`rounded-xl p-5 border ${leftLevel.bg} border-purple-200`}>
            <div className="flex items-center gap-2 mb-2">
              <Ear className="w-5 h-5 text-purple-600" />
              <h4 className="font-bold text-purple-800">Left Ear</h4>
            </div>
            <p className={`text-2xl font-bold ${leftLevel.color}`}>{leftLevel.label}</p>
            <p className="text-sm text-slate-600 mt-1">Average: {avgLeft} dB HL</p>
          </div>
        </div>

        {/* Chart */}
        <LiveAudiogramChart rightEarData={rightEarData} leftEarData={leftEarData} />

        {/* Test Details */}
        <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 mt-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
            <div>
              <p className="text-xs text-slate-500">Client</p>
              <p className="font-medium text-slate-900">{client.full_name}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Technician</p>
              <p className="font-medium text-slate-900">{currentUser?.full_name}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Conduction</p>
              <p className="font-medium text-slate-900 capitalize">{conductionType}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Date & Time</p>
              <p className="font-medium text-slate-900">{new Date().toLocaleString()}</p>
            </div>
          </div>
        </div>

        {/* Notes */}
        <div className="mt-4">
          <label className="text-sm font-medium text-slate-700 mb-1.5 block">Clinical Notes</label>
          <textarea
            value={testNotes}
            onChange={(e) => setTestNotes(e.target.value)}
            placeholder="Observations, client behavior, test conditions, equipment used..."
            rows={3}
            className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent resize-none"
          />
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-3 mt-6">
          <button
            onClick={onSubmit}
            disabled={submitting}
            className="flex-1 flex items-center justify-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-6 py-3.5 rounded-xl font-semibold transition-colors shadow-lg disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <>
                <Send className="w-5 h-5" />
                Submit for Review & Approval
              </>
            )}
          </button>
          <button
            onClick={onRetake}
            className="flex items-center justify-center gap-2 border border-slate-300 text-slate-700 hover:bg-slate-50 px-6 py-3.5 rounded-xl font-semibold transition-colors"
          >
            <RotateCcw className="w-5 h-5" />
            Retake
          </button>
          <button
            onClick={onReset}
            className="flex items-center justify-center gap-2 border border-slate-300 text-slate-700 hover:bg-slate-50 px-6 py-3.5 rounded-xl font-semibold transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            Back
          </button>
        </div>

        {/* Auto-review info */}
        <div className="bg-blue-50 rounded-xl p-3 border border-blue-200 mt-4">
          <div className="flex items-start gap-2">
            <ClipboardCheck className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-blue-700">
              <span className="font-semibold">Auto-review:</span> Results will be sent to Kingstone Katebe and super admins for review and approval. A follow-up appointment will be automatically scheduled upon approval.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AudiometerWorkstationView;
