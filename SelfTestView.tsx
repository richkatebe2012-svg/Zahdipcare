import React, { useState, useRef, useCallback, useEffect } from 'react';
import { useAppContext } from '@/contexts/AppContext';
import { supabase } from '@/lib/supabase';
import { toast } from '@/components/ui/use-toast';
import ClientSelector from '@/components/self-test/ClientSelector';
import type { AudiogramPoint, Client } from '@/types';
import {
  Volume2, VolumeX, Play, Square, CheckCircle2, ArrowRight,
  Ear, RotateCcw, Send, AlertTriangle, Info, Headphones,
  Users, UserCheck, ArrowLeft, Shield, Smartphone, Monitor,
  ClipboardCheck, Clock, User as UserIcon
} from 'lucide-react';

const FREQUENCIES = [250, 500, 1000, 2000, 4000, 8000];
const FREQ_LABELS = ['250 Hz', '500 Hz', '1 kHz', '2 kHz', '4 kHz', '8 kHz'];
const DB_LEVELS = [10, 20, 30, 40, 50, 60, 70, 80];

// Authorized staff for assisted testing
const AUTHORIZED_STAFF_EMAILS = [
  'ruthlungu2718@gmail.com',
  'nowanga945@gmail.com',
  'mbewe1sinoya@gmail.com',
  'richkatebe2012@gmail.com',
  'kkatebe@hotmail.com',
];

type TestMode = 'select' | 'self' | 'assisted';
type TestPhase = 'intro' | 'client-select' | 'testing' | 'results';
type EarSide = 'left' | 'right';

const SelfTestView: React.FC = () => {
  const { currentUser } = useAppContext();
  const [testMode, setTestMode] = useState<TestMode>('select');
  const [phase, setPhase] = useState<TestPhase>('intro');
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [currentEar, setCurrentEar] = useState<EarSide>('right');
  const [currentFreqIdx, setCurrentFreqIdx] = useState(0);
  const [currentDbIdx, setCurrentDbIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [leftEarData, setLeftEarData] = useState<AudiogramPoint[]>([]);
  const [rightEarData, setRightEarData] = useState<AudiogramPoint[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscillatorRef = useRef<OscillatorNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);

  const isClient = currentUser?.role === 'client';
  const isStaff = !isClient;
  const isAuthorizedForAssisted = isStaff && currentUser?.email &&
    AUTHORIZED_STAFF_EMAILS.includes(currentUser.email.toLowerCase());

  // Auto-set mode for client users (skip mode selection)
  useEffect(() => {
    if (isClient && testMode === 'select') {
      setTestMode('self');
    }
  }, [isClient, testMode]);


  // Detect device info
  const getDeviceInfo = () => {
    const ua = navigator.userAgent;
    const isMobile = /Mobile|Android|iPhone|iPad/i.test(ua);
    const isTablet = /iPad|Tablet/i.test(ua);
    const browser = /Chrome/i.test(ua) ? 'Chrome' :
      /Firefox/i.test(ua) ? 'Firefox' :
      /Safari/i.test(ua) ? 'Safari' : 'Other';
    const device = isTablet ? 'Tablet' : isMobile ? 'Mobile' : 'Desktop';
    return `${device} - ${browser} - ${new Date().toLocaleString()}`;
  };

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
      oscillator.type = 'sine';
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
      gainRef.current = gainNode;
      setIsPlaying(true);
      setTimeout(() => {
        try { oscillator.stop(); } catch {}
        setIsPlaying(false);
      }, 2000);
    } catch (err) {
      console.error('Audio error:', err);
    }
  }, [currentEar]);

  const stopTone = () => {
    if (oscillatorRef.current) {
      try { oscillatorRef.current.stop(); } catch {}
      setIsPlaying(false);
    }
  };

  const handleHeard = () => {
    stopTone();
    const point: AudiogramPoint = {
      frequency: FREQUENCIES[currentFreqIdx],
      decibel: DB_LEVELS[currentDbIdx],
    };
    if (currentEar === 'right') {
      setRightEarData(prev => [...prev, point]);
    } else {
      setLeftEarData(prev => [...prev, point]);
    }
    if (currentFreqIdx < FREQUENCIES.length - 1) {
      setCurrentFreqIdx(prev => prev + 1);
      setCurrentDbIdx(0);
    } else if (currentEar === 'right') {
      setCurrentEar('left');
      setCurrentFreqIdx(0);
      setCurrentDbIdx(0);
      toast({ title: 'Right Ear Complete', description: 'Now testing left ear. Switch headphone to left ear.' });
    } else {
      setPhase('results');
    }
  };

  const handleNotHeard = () => {
    stopTone();
    if (currentDbIdx < DB_LEVELS.length - 1) {
      setCurrentDbIdx(prev => prev + 1);
    } else {
      handleHeard();
    }
  };

  const startTest = () => {
    setPhase('testing');
    setCurrentEar('right');
    setCurrentFreqIdx(0);
    setCurrentDbIdx(0);
    setLeftEarData([]);
    setRightEarData([]);
  };

  const resetAll = () => {
    setTestMode('select');
    setPhase('intro');
    setSelectedClient(null);
    setCurrentEar('right');
    setCurrentFreqIdx(0);
    setCurrentDbIdx(0);
    setLeftEarData([]);
    setRightEarData([]);
  };

  const submitResults = async () => {
    if (!currentUser) return;
    setSubmitting(true);

    try {
      let clientId: string | null = null;

      if (testMode === 'assisted' && selectedClient) {
        clientId = selectedClient.id;
      } else {
        // Client self-test: find client record by email
        const { data: clientData } = await supabase
          .from('clients')
          .select('id')
          .eq('email', currentUser.email)
          .single();
        clientId = clientData?.id || null;
      }

      if (!clientId) {
        toast({ title: 'Error', description: 'Could not find client record.', variant: 'destructive' });
        setSubmitting(false);
        return;
      }

      const isAssisted = testMode === 'assisted';
      const deviceInfo = getDeviceInfo();
      const testType = isAssisted ? 'staff_assisted' : 'self_test';
      const notes = isAssisted
        ? `Staff-assisted hearing test conducted by ${currentUser.full_name} (${currentUser.title || currentUser.role}) for ${selectedClient?.full_name}. Device: ${deviceInfo}`
        : 'Self-administered hearing test';

      const insertData: any = {
        client_id: clientId,
        test_type: testType,
        left_ear_data: leftEarData,
        right_ear_data: rightEarData,
        notes,
        status: 'pending',
      };

      if (isAssisted) {
        insertData.conducted_by = currentUser.id;
        insertData.conducted_by_name = currentUser.full_name;
        insertData.device_info = deviceInfo;
      }

      const { error } = await supabase.from('audiograms').insert(insertData);

      if (error) {
        console.error('Insert error:', error);
        toast({ title: 'Error', description: 'Could not save test results.', variant: 'destructive' });
        setSubmitting(false);
        return;
      }

      // Send notification to Kingstone Katebe for review
      const { data: kingstonUser } = await supabase
        .from('users')
        .select('id')
        .eq('email', 'kkatebe@hotmail.com')
        .single();

      if (kingstonUser) {
        const clientName = isAssisted ? selectedClient?.full_name : currentUser.full_name;
        await supabase.from('notifications').insert({
          user_id: kingstonUser.id,
          title: `New Hearing Test - ${isAssisted ? 'Staff Assisted' : 'Self Test'}`,
          message: `${clientName} has completed a ${isAssisted ? 'staff-assisted' : 'self-administered'} hearing test${isAssisted ? ` (conducted by ${currentUser.full_name})` : ''}. Please review and approve the audiogram results.`,
          type: 'audiogram_review',
          is_read: false,
        });
      }

      // Also notify all super_admins
      const { data: admins } = await supabase
        .from('users')
        .select('id')
        .eq('role', 'super_admin')
        .neq('email', 'kkatebe@hotmail.com');

      if (admins) {
        for (const admin of admins) {
          const clientName = isAssisted ? selectedClient?.full_name : currentUser.full_name;
          await supabase.from('notifications').insert({
            user_id: admin.id,
            title: `Audiogram Pending Review`,
            message: `${clientName}'s ${isAssisted ? 'staff-assisted' : 'self'} hearing test is ready for review.`,
            type: 'audiogram_review',
            is_read: false,
          });
        }
      }

      const modeLabel = isAssisted ? 'Staff-assisted test' : 'Self-test';
      toast({
        title: 'Test Submitted!',
        description: `${modeLabel} results have been sent for review and approval.`,
      });
    } catch (err) {
      console.error('Submit error:', err);
      toast({ title: 'Error', description: 'An error occurred while submitting.', variant: 'destructive' });
    }

    setSubmitting(false);
  };

  const getHearingLevel = (avgDb: number): { label: string; color: string; desc: string } => {
    if (avgDb <= 20) return { label: 'Normal', color: 'text-green-600', desc: 'No significant hearing loss detected.' };
    if (avgDb <= 40) return { label: 'Mild Loss', color: 'text-amber-600', desc: 'You may have difficulty hearing soft sounds.' };
    if (avgDb <= 55) return { label: 'Moderate Loss', color: 'text-orange-600', desc: 'You may struggle with normal conversation.' };
    if (avgDb <= 70) return { label: 'Moderately Severe', color: 'text-red-500', desc: 'You likely need hearing aids.' };
    return { label: 'Severe Loss', color: 'text-red-700', desc: 'Professional evaluation strongly recommended.' };
  };

  const avgRight = rightEarData.length > 0 ? Math.round(rightEarData.reduce((s, p) => s + p.decibel, 0) / rightEarData.length) : 0;
  const avgLeft = leftEarData.length > 0 ? Math.round(leftEarData.reduce((s, p) => s + p.decibel, 0) / leftEarData.length) : 0;
  const rightLevel = getHearingLevel(avgRight);
  const leftLevel = getHearingLevel(avgLeft);

  const totalSteps = FREQUENCIES.length * 2;
  const currentStep = (currentEar === 'right' ? 0 : FREQUENCIES.length) + currentFreqIdx;
  const progress = phase === 'results' ? 100 : Math.round((currentStep / totalSteps) * 100);

  // ─── MODE SELECTION (Staff only) ───
  if (testMode === 'select' && isStaff) {
    return (
      <div className="space-y-6 max-w-4xl mx-auto">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Volume2 className="w-6 h-6 text-purple-600" />
            Hearing Test Engine
          </h2>
          <p className="text-slate-500 text-sm">Select a testing mode to begin</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Self-Test Mode */}
          <button
            onClick={() => { setTestMode('self'); setPhase('intro'); }}
            className="bg-white rounded-2xl border-2 border-slate-200 hover:border-purple-400 p-6 shadow-sm hover:shadow-lg transition-all text-left group"
          >
            <div className="w-14 h-14 rounded-2xl bg-purple-50 flex items-center justify-center mb-4 group-hover:bg-purple-100 transition-colors">
              <Headphones className="w-7 h-7 text-purple-600" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 mb-2">Self-Test Mode</h3>
            <p className="text-sm text-slate-500 mb-4">
              Take a hearing test yourself. Results will be saved to your profile for review.
            </p>
            <div className="flex items-center gap-2 text-purple-600 font-medium text-sm">
              <Play className="w-4 h-4" />
              Start Self-Test
              <ArrowRight className="w-4 h-4 ml-auto group-hover:translate-x-1 transition-transform" />
            </div>
          </button>

          {/* Staff-Assisted Mode */}
          <button
            onClick={() => {
              if (!isAuthorizedForAssisted) {
                toast({
                  title: 'Access Restricted',
                  description: 'You are not authorized for staff-assisted testing. Contact your administrator.',
                  variant: 'destructive',
                });
                return;
              }
              setTestMode('assisted');
              setPhase('client-select');
            }}
            className={`bg-white rounded-2xl border-2 p-6 shadow-sm transition-all text-left group ${
              isAuthorizedForAssisted
                ? 'border-slate-200 hover:border-teal-400 hover:shadow-lg cursor-pointer'
                : 'border-slate-100 opacity-60 cursor-not-allowed'
            }`}
          >
            <div className="w-14 h-14 rounded-2xl bg-teal-50 flex items-center justify-center mb-4 group-hover:bg-teal-100 transition-colors">
              <Users className="w-7 h-7 text-teal-600" />
            </div>
            <div className="flex items-center gap-2 mb-2">
              <h3 className="text-xl font-bold text-slate-900">Staff-Assisted Mode</h3>
              {!isAuthorizedForAssisted && (
                <span className="text-[10px] font-bold bg-red-100 text-red-600 px-2 py-0.5 rounded-full">RESTRICTED</span>
              )}
            </div>
            <p className="text-sm text-slate-500 mb-4">
              Run a hearing test on behalf of a client. Select or register a client first, then guide them through the test.
            </p>
            <div className={`flex items-center gap-2 font-medium text-sm ${
              isAuthorizedForAssisted ? 'text-teal-600' : 'text-slate-400'
            }`}>
              <UserCheck className="w-4 h-4" />
              Start Client Test
              <ArrowRight className="w-4 h-4 ml-auto group-hover:translate-x-1 transition-transform" />
            </div>
          </button>
        </div>

        {/* Info Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-gradient-to-br from-purple-50 to-violet-50 rounded-xl p-4 border border-purple-100">
            <div className="flex items-center gap-2 mb-2">
              <Smartphone className="w-4 h-4 text-purple-600" />
              <h4 className="text-sm font-bold text-purple-800">Client Has Phone</h4>
            </div>
            <p className="text-xs text-purple-600">Client uses their own device to take the self-test at home or in clinic.</p>
          </div>
          <div className="bg-gradient-to-br from-teal-50 to-cyan-50 rounded-xl p-4 border border-teal-100">
            <div className="flex items-center gap-2 mb-2">
              <Monitor className="w-4 h-4 text-teal-600" />
              <h4 className="text-sm font-bold text-teal-800">Walk-in Client</h4>
            </div>
            <p className="text-xs text-teal-600">Staff uses their device to test walk-in clients without smartphones.</p>
          </div>
          <div className="bg-gradient-to-br from-amber-50 to-orange-50 rounded-xl p-4 border border-amber-100">
            <div className="flex items-center gap-2 mb-2">
              <ClipboardCheck className="w-4 h-4 text-amber-600" />
              <h4 className="text-sm font-bold text-amber-800">Auto Review</h4>
            </div>
            <p className="text-xs text-amber-600">All tests are automatically sent to Kingstone Katebe for review & approval.</p>
          </div>
        </div>

        {/* Authorized Staff List */}
        {isAuthorizedForAssisted && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <h4 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
              <Shield className="w-4 h-4 text-teal-600" />
              Authorized Staff for Assisted Testing
            </h4>
            <div className="flex flex-wrap gap-2">
              {['Ruth Lungu', 'Alphar Nowanga', 'Sinoya Mbewe', 'Richard Katebe', 'Kingstone Katebe'].map(name => (
                <span
                  key={name}
                  className={`text-xs font-medium px-3 py-1.5 rounded-full ${
                    currentUser?.full_name?.includes(name.split(' ')[1])
                      ? 'bg-teal-100 text-teal-700 ring-2 ring-teal-300'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {name}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ─── CLIENT SELECT (Staff-Assisted) ───
  if (testMode === 'assisted' && phase === 'client-select') {
    return (
      <div className="space-y-6 max-w-4xl mx-auto">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-6 h-6 text-teal-600" />
            Staff-Assisted Hearing Test
          </h2>
          <p className="text-slate-500 text-sm">
            Conducted by: <span className="font-medium text-slate-700">{currentUser?.full_name}</span>
          </p>
        </div>

        <ClientSelector
          onSelectClient={(client) => {
            setSelectedClient(client);
            setPhase('intro');
          }}
          onBack={resetAll}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Volume2 className="w-6 h-6 text-purple-600" />
            {testMode === 'assisted' ? 'Staff-Assisted Hearing Test' : 'Hearing Self-Test'}
          </h2>
          <p className="text-slate-500 text-sm">
            {testMode === 'assisted'
              ? `Testing: ${selectedClient?.full_name} | Staff: ${currentUser?.full_name}`
              : 'Tone-based hearing assessment'
            }
          </p>
        </div>
        {(isStaff && phase !== 'testing') && (
          <button
            onClick={resetAll}
            className="flex items-center gap-2 text-sm text-slate-500 hover:text-slate-700 px-3 py-2 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
        )}
      </div>

      {/* Staff-Assisted Banner */}
      {testMode === 'assisted' && selectedClient && phase !== 'results' && (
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
                <span className="flex items-center gap-1">
                  <UserIcon className="w-3 h-3" />
                  {selectedClient.gender || 'Not specified'}
                </span>
                {selectedClient.phone && (
                  <span className="flex items-center gap-1">
                    <Smartphone className="w-3 h-3" />
                    {selectedClient.phone}
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold bg-teal-200 text-teal-800 px-2.5 py-1 rounded-full">
                STAFF-ASSISTED
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Intro Phase */}
      {phase === 'intro' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm">
          <div className="text-center max-w-lg mx-auto">
            <div className="w-20 h-20 rounded-2xl bg-purple-50 flex items-center justify-center mx-auto mb-6">
              <Headphones className="w-10 h-10 text-purple-600" />
            </div>
            <h3 className="text-2xl font-bold text-slate-900 mb-3">Before You Begin</h3>
            <div className="space-y-4 text-left">
              <div className="bg-amber-50 rounded-xl p-4 border border-amber-200">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                  <div className="text-sm text-amber-800">
                    <p className="font-semibold mb-1">Important Instructions:</p>
                    <ul className="space-y-1 text-amber-700">
                      <li>1. Use headphones or earbuds for accurate results</li>
                      <li>2. Find a quiet environment</li>
                      <li>3. Set your device volume to about 50%</li>
                      <li>4. The test takes approximately 3-5 minutes</li>
                    </ul>
                  </div>
                </div>
              </div>

              {testMode === 'assisted' && (
                <div className="bg-teal-50 rounded-xl p-4 border border-teal-200">
                  <div className="flex items-start gap-3">
                    <UserCheck className="w-5 h-5 text-teal-600 flex-shrink-0 mt-0.5" />
                    <div className="text-sm text-teal-700">
                      <p className="font-semibold mb-1">Staff-Assisted Mode:</p>
                      <ul className="space-y-1 text-teal-600">
                        <li>1. Place headphones on the client</li>
                        <li>2. Play each tone and ask the client if they hear it</li>
                        <li>3. Press the response button based on the client&apos;s signal</li>
                        <li>4. Guide the client through each frequency</li>
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              <div className="bg-blue-50 rounded-xl p-4 border border-blue-200">
                <div className="flex items-start gap-3">
                  <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                  <div className="text-sm text-blue-700">
                    <p>
                      {testMode === 'assisted'
                        ? 'Play tones at different frequencies. Press "Heard" when the client signals they hear the tone, or "Not Heard" if they don\'t. Test right ear first, then left.'
                        : 'You\'ll hear tones at different frequencies. Press "I Can Hear It" when you hear the tone, or "I Can\'t Hear It" if you don\'t. We\'ll test your right ear first, then left.'
                      }
                    </p>
                  </div>
                </div>
              </div>
            </div>
            <button
              onClick={startTest}
              className={`mt-6 px-8 py-4 rounded-xl font-semibold flex items-center gap-2 mx-auto transition-all shadow-lg ${
                testMode === 'assisted'
                  ? 'bg-gradient-to-r from-teal-600 to-teal-700 hover:from-teal-700 hover:to-teal-800 text-white shadow-teal-500/25'
                  : 'bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 text-white shadow-purple-500/25'
              }`}
            >
              <Play className="w-5 h-5" />
              {testMode === 'assisted' ? 'Start Client Test' : 'Start Hearing Test'}
            </button>
          </div>
        </div>
      )}

      {/* Testing Phase */}
      {phase === 'testing' && (
        <div className="space-y-4">
          {/* Progress */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-slate-700">
                Testing {currentEar === 'right' ? 'Right' : 'Left'} Ear — {FREQ_LABELS[currentFreqIdx]}
              </span>
              <span className={`text-sm font-bold ${testMode === 'assisted' ? 'text-teal-600' : 'text-purple-600'}`}>{progress}%</span>
            </div>
            <div className="w-full bg-slate-100 rounded-full h-3">
              <div
                className={`h-3 rounded-full transition-all duration-500 ${
                  testMode === 'assisted'
                    ? 'bg-gradient-to-r from-teal-500 to-teal-600'
                    : 'bg-gradient-to-r from-purple-500 to-purple-600'
                }`}
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          {/* Test Panel */}
          <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm text-center">
            <div className="mb-6">
              <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold ${
                currentEar === 'right' ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'
              }`}>
                <Ear className="w-4 h-4" />
                {currentEar === 'right' ? 'Right Ear' : 'Left Ear'}
              </div>
            </div>

            <div className="mb-6">
              <p className="text-3xl font-bold text-slate-900">{FREQ_LABELS[currentFreqIdx]}</p>
              <p className="text-slate-500 mt-1">at {DB_LEVELS[currentDbIdx]} dB</p>
            </div>

            {/* Play Button */}
            <button
              onClick={() => playTone(FREQUENCIES[currentFreqIdx], DB_LEVELS[currentDbIdx])}
              disabled={isPlaying}
              className={`w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-8 transition-all ${
                isPlaying
                  ? `${testMode === 'assisted' ? 'bg-teal-100 ring-4 ring-teal-200' : 'bg-purple-100 ring-4 ring-purple-200'} animate-pulse`
                  : `${testMode === 'assisted' ? 'bg-teal-600 hover:bg-teal-700 shadow-lg shadow-teal-500/30' : 'bg-purple-600 hover:bg-purple-700 shadow-lg shadow-purple-500/30'}`
              }`}
            >
              {isPlaying ? (
                <Volume2 className={`w-10 h-10 ${testMode === 'assisted' ? 'text-teal-600' : 'text-purple-600'}`} />
              ) : (
                <Play className="w-10 h-10 text-white ml-1" />
              )}
            </button>

            <p className="text-sm text-slate-500 mb-6">
              {isPlaying
                ? (testMode === 'assisted' ? 'Tone playing... Ask client if they can hear it' : 'Tone playing... Can you hear it?')
                : 'Tap to play the tone'
              }
            </p>

            {/* Response Buttons */}
            <div className="flex gap-4 justify-center">
              <button
                onClick={handleHeard}
                className="flex items-center gap-2 bg-green-500 hover:bg-green-600 text-white px-8 py-4 rounded-xl font-semibold transition-colors shadow-lg"
              >
                <CheckCircle2 className="w-5 h-5" />
                {testMode === 'assisted' ? 'Heard' : 'I Can Hear It'}
              </button>
              <button
                onClick={handleNotHeard}
                className="flex items-center gap-2 bg-red-500 hover:bg-red-600 text-white px-8 py-4 rounded-xl font-semibold transition-colors shadow-lg"
              >
                <VolumeX className="w-5 h-5" />
                {testMode === 'assisted' ? 'Not Heard' : "I Can't Hear It"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Results Phase */}
      {phase === 'results' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-xl font-bold text-slate-900 mb-6 text-center">
              {testMode === 'assisted'
                ? `Hearing Test Results — ${selectedClient?.full_name}`
                : 'Your Hearing Test Results'
              }
            </h3>

            {/* Test Mode Badge */}
            {testMode === 'assisted' && (
              <div className="flex items-center justify-center gap-3 mb-6">
                <span className="text-xs font-bold bg-teal-100 text-teal-700 px-3 py-1.5 rounded-full flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5" />
                  Staff-Assisted Test
                </span>
                <span className="text-xs text-slate-500">
                  Conducted by {currentUser?.full_name}
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
              {/* Right Ear */}
              <div className="bg-blue-50 rounded-xl p-5 border border-blue-200">
                <div className="flex items-center gap-2 mb-3">
                  <Ear className="w-5 h-5 text-blue-600" />
                  <h4 className="font-bold text-blue-800">Right Ear</h4>
                </div>
                <p className={`text-2xl font-bold ${rightLevel.color}`}>{rightLevel.label}</p>
                <p className="text-sm text-slate-600 mt-1">Average: {avgRight} dB</p>
                <p className="text-xs text-slate-500 mt-2">{rightLevel.desc}</p>
              </div>
              {/* Left Ear */}
              <div className="bg-purple-50 rounded-xl p-5 border border-purple-200">
                <div className="flex items-center gap-2 mb-3">
                  <Ear className="w-5 h-5 text-purple-600" />
                  <h4 className="font-bold text-purple-800">Left Ear</h4>
                </div>
                <p className={`text-2xl font-bold ${leftLevel.color}`}>{leftLevel.label}</p>
                <p className="text-sm text-slate-600 mt-1">Average: {avgLeft} dB</p>
                <p className="text-xs text-slate-500 mt-2">{leftLevel.desc}</p>
              </div>
            </div>

            {/* Audiogram Chart */}
            <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 mb-6">
              <h4 className="text-sm font-semibold text-slate-700 mb-3">Audiogram</h4>
              <div className="relative h-48">
                <svg viewBox="0 0 600 200" className="w-full h-full">
                  {DB_LEVELS.map((db, i) => (
                    <g key={db}>
                      <line x1="60" y1={20 + i * 22} x2="580" y2={20 + i * 22} stroke="#e2e8f0" strokeWidth="1" />
                      <text x="50" y={25 + i * 22} textAnchor="end" className="text-[10px]" fill="#94a3b8">{db}</text>
                    </g>
                  ))}
                  {FREQUENCIES.map((f, i) => (
                    <g key={f}>
                      <line x1={80 + i * 95} y1="10" x2={80 + i * 95} y2="190" stroke="#e2e8f0" strokeWidth="1" />
                      <text x={80 + i * 95} y="200" textAnchor="middle" className="text-[10px]" fill="#94a3b8">{FREQ_LABELS[i]}</text>
                    </g>
                  ))}
                  {rightEarData.length > 1 && (
                    <polyline
                      points={rightEarData.map((p, i) => `${80 + i * 95},${20 + DB_LEVELS.indexOf(p.decibel) * 22}`).join(' ')}
                      fill="none" stroke="#3b82f6" strokeWidth="2"
                    />
                  )}
                  {rightEarData.map((p, i) => (
                    <circle key={`r-${i}`} cx={80 + i * 95} cy={20 + DB_LEVELS.indexOf(p.decibel) * 22} r="6" fill="#3b82f6" stroke="white" strokeWidth="2" />
                  ))}
                  {leftEarData.length > 1 && (
                    <polyline
                      points={leftEarData.map((p, i) => `${80 + i * 95},${20 + DB_LEVELS.indexOf(p.decibel) * 22}`).join(' ')}
                      fill="none" stroke="#9333ea" strokeWidth="2" strokeDasharray="5,3"
                    />
                  )}
                  {leftEarData.map((p, i) => (
                    <g key={`l-${i}`}>
                      <line x1={74 + i * 95} y1={14 + DB_LEVELS.indexOf(p.decibel) * 22} x2={86 + i * 95} y2={26 + DB_LEVELS.indexOf(p.decibel) * 22} stroke="#9333ea" strokeWidth="2" />
                      <line x1={86 + i * 95} y1={14 + DB_LEVELS.indexOf(p.decibel) * 22} x2={74 + i * 95} y2={26 + DB_LEVELS.indexOf(p.decibel) * 22} stroke="#9333ea" strokeWidth="2" />
                    </g>
                  ))}
                </svg>
              </div>
              <div className="flex items-center justify-center gap-6 mt-2">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-blue-500" />
                  <span className="text-xs text-slate-500">Right Ear</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-purple-500" />
                  <span className="text-xs text-slate-500">Left Ear</span>
                </div>
              </div>
            </div>

            {/* Test Metadata */}
            {testMode === 'assisted' && (
              <div className="bg-teal-50 rounded-xl p-4 border border-teal-200 mb-6">
                <h4 className="text-sm font-semibold text-teal-800 mb-2 flex items-center gap-2">
                  <ClipboardCheck className="w-4 h-4" />
                  Test Details
                </h4>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-teal-600">Client</p>
                    <p className="font-medium text-teal-900">{selectedClient?.full_name}</p>
                  </div>
                  <div>
                    <p className="text-xs text-teal-600">Conducted By</p>
                    <p className="font-medium text-teal-900">{currentUser?.full_name}</p>
                  </div>
                  <div>
                    <p className="text-xs text-teal-600">Test Mode</p>
                    <p className="font-medium text-teal-900">Staff-Assisted</p>
                  </div>
                  <div>
                    <p className="text-xs text-teal-600">Date & Time</p>
                    <p className="font-medium text-teal-900">{new Date().toLocaleString()}</p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-xs text-teal-600">Device</p>
                    <p className="font-medium text-teal-900 text-xs">{getDeviceInfo()}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button
                onClick={submitResults}
                disabled={submitting}
                className={`flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-semibold transition-colors shadow-lg disabled:opacity-50 ${
                  testMode === 'assisted'
                    ? 'bg-teal-600 hover:bg-teal-700 text-white'
                    : 'bg-teal-600 hover:bg-teal-700 text-white'
                }`}
              >
                {submitting ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <Send className="w-5 h-5" />
                    Submit for Review & Approval
                  </>
                )}
              </button>
              <button
                onClick={startTest}
                className="flex items-center justify-center gap-2 border border-slate-300 text-slate-700 hover:bg-slate-50 px-6 py-3 rounded-xl font-semibold transition-colors"
              >
                <RotateCcw className="w-5 h-5" />
                Retake Test
              </button>
              {testMode === 'assisted' && (
                <button
                  onClick={resetAll}
                  className="flex items-center justify-center gap-2 border border-slate-300 text-slate-700 hover:bg-slate-50 px-6 py-3 rounded-xl font-semibold transition-colors"
                >
                  <Users className="w-5 h-5" />
                  Test Another Client
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SelfTestView;
