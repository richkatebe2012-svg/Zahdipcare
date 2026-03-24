import React from 'react';
import { useAppContext } from '@/contexts/AppContext';
import SignatureBadge from '@/components/signatures/SignatureBadge';
import LoginScreen from './LoginScreen';
import Sidebar from './Sidebar';

import TopBar from './TopBar';
import MobileNav from './MobileNav';
import DashboardView from './views/DashboardView';
import StaffView from './views/StaffView';
import ClientsView from './views/ClientsView';
import AppointmentsView from './views/AppointmentsView';
import FinancialsView from './views/FinancialsView';
import ReportsView from './views/ReportsView';
import BoardView from './views/BoardView';
import SignLanguageView from './views/SignLanguageView';
import NotificationsView from './views/NotificationsView';
import SettingsView from './views/SettingsView';
import EarImageReviewView from './views/EarImageReviewView';
import ClientDashboardView from './views/ClientDashboardView';
import SelfTestView from './views/SelfTestView';
import PrescriptionsView from './views/PrescriptionsView';
import AudiogramReviewView from './views/AudiogramReviewView';
import AudiometerWorkstationView from './views/AudiometerWorkstationView';
import HearingAidFittingView from './views/HearingAidFittingView';

const AppLayout: React.FC = () => {
  const { isAuthenticated, activeView, sidebarOpen, currentUser } = useAppContext();

  if (!isAuthenticated) {
    return <LoginScreen />;
  }

  const isClient = currentUser?.role === 'client';

  const renderView = () => {
    switch (activeView) {
      case 'dashboard': return <DashboardView />;
      case 'staff': return <StaffView />;
      case 'clients': return <ClientsView />;
      case 'appointments': return <AppointmentsView />;
      case 'financials': return <FinancialsView />;
      case 'reports': return <ReportsView />;
      case 'board': return <BoardView />;
      case 'sign-language': return <SignLanguageView />;
      case 'notifications': return <NotificationsView />;
      case 'settings': return <SettingsView />;
      case 'ear-images': return <EarImageReviewView />;
      case 'client-dashboard': return <ClientDashboardView />;
      case 'self-test': return <SelfTestView />;
      case 'prescriptions': return <PrescriptionsView />;
      case 'audiogram-review': return <AudiogramReviewView />;
      case 'audiometer': return <AudiometerWorkstationView />;
      case 'fittings': return <HearingAidFittingView />;
      case 'my-appointments': return <ClientAppointmentsView />;
      case 'my-records': return <ClientRecordsView />;
      default: return isClient ? <ClientDashboardView /> : <DashboardView />;
    }
  };





  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar />
      <div className={`transition-all duration-300 ${sidebarOpen ? 'lg:ml-64' : 'lg:ml-20'}`}>
        <TopBar />
        <main className="p-4 lg:p-6 pb-24 lg:pb-6">
          {renderView()}
        </main>
      </div>
      <MobileNav />
    </div>
  );
};

// Client Appointments View (inline)
const ClientAppointmentsView: React.FC = () => {
  const { currentUser } = useAppContext();
  const [appointments, setAppointments] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    loadAppointments();
  }, [currentUser]);

  const loadAppointments = async () => {
    if (!currentUser) return;
    const { supabase } = await import('@/lib/supabase');
    
    const { data: clientData } = await supabase
      .from('clients')
      .select('id')
      .eq('email', currentUser.email)
      .single();

    if (clientData) {
      const { data } = await supabase
        .from('appointments')
        .select('*, users(*)')
        .eq('client_id', clientData.id)
        .order('date', { ascending: true });
      if (data) setAppointments(data);
    }
    setLoading(false);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-48">
        <div className="w-8 h-8 border-3 border-teal-200 border-t-teal-600 rounded-full animate-spin" />
      </div>
    );
  }

  const upcoming = appointments.filter(a => a.status === 'scheduled');
  const past = appointments.filter(a => a.status !== 'scheduled');

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">My Appointments</h2>
        <p className="text-slate-500 text-sm">{upcoming.length} upcoming, {past.length} past</p>
      </div>

      {upcoming.length > 0 && (
        <div>
          <h3 className="text-lg font-semibold text-slate-900 mb-3">Upcoming</h3>
          <div className="space-y-3">
            {upcoming.map((appt) => (
              <div key={appt.id} className="bg-white rounded-2xl border border-blue-200 p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-slate-900">{appt.type || 'Consultation'}</p>
                    <p className="text-sm text-slate-500">
                      {new Date(appt.date).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })} at {appt.time}
                    </p>
                    {appt.users && <p className="text-xs text-slate-400 mt-1">With: {appt.users.full_name}</p>}
                    {appt.notes && <p className="text-xs text-slate-500 mt-1">Notes: {appt.notes}</p>}
                  </div>
                  <span className="bg-blue-100 text-blue-700 text-xs font-medium px-3 py-1 rounded-full">Scheduled</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {past.length > 0 && (
        <div>
          <h3 className="text-lg font-semibold text-slate-900 mb-3">Past Appointments</h3>
          <div className="space-y-3">
            {past.map((appt) => (
              <div key={appt.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm opacity-75">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-slate-900">{appt.type || 'Consultation'}</p>
                    <p className="text-sm text-slate-500">
                      {new Date(appt.date).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
                    </p>
                  </div>
                  <span className={`text-xs font-medium px-3 py-1 rounded-full ${
                    appt.status === 'completed' ? 'bg-green-100 text-green-700' :
                    appt.status === 'cancelled' ? 'bg-red-100 text-red-700' :
                    'bg-amber-100 text-amber-700'
                  }`}>{appt.status}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {appointments.length === 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <p className="text-slate-500">No appointments scheduled yet.</p>
          <p className="text-sm text-slate-400 mt-1">Your care team will schedule appointments for you.</p>
        </div>
      )}
    </div>
  );
};

// Client Records View (inline)
const ClientRecordsView: React.FC = () => {
  const { currentUser } = useAppContext();
  const [client, setClient] = React.useState<any>(null);
  const [prescriptions, setPrescriptions] = React.useState<any[]>([]);
  const [audiograms, setAudiograms] = React.useState<any[]>([]);
  const [earImages, setEarImages] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    loadRecords();
  }, [currentUser]);

  const loadRecords = async () => {
    if (!currentUser) return;
    const { supabase } = await import('@/lib/supabase');
    
    const { data: clientData } = await supabase
      .from('clients')
      .select('*')
      .eq('email', currentUser.email)
      .single();

    if (clientData) {
      setClient(clientData);
      const [presRes, audioRes, imgRes] = await Promise.all([
        supabase.from('prescriptions').select('*').eq('client_id', clientData.id).order('created_at', { ascending: false }),
        supabase.from('audiograms').select('*').eq('client_id', clientData.id).order('created_at', { ascending: false }),
        supabase.from('ear_images').select('*').eq('client_id', clientData.id).order('created_at', { ascending: false }),
      ]);
      if (presRes.data) setPrescriptions(presRes.data);
      if (audioRes.data) setAudiograms(audioRes.data);
      if (imgRes.data) setEarImages(imgRes.data);
    }
    setLoading(false);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-48">
        <div className="w-8 h-8 border-3 border-teal-200 border-t-teal-600 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">My Health Records</h2>
        <p className="text-slate-500 text-sm">Your hearing health information</p>
      </div>

      {/* Hearing Info */}
      {client && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">Hearing Information</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-xs text-slate-500">Hearing History</p>
              <p className="font-medium text-slate-900">{client.hearing_history || 'Not recorded'}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Ear Condition</p>
              <p className="font-medium text-slate-900">{client.ear_condition || 'Not recorded'}</p>
            </div>
          </div>
        </div>
      )}

      {/* Audiograms */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <h3 className="text-lg font-semibold text-slate-900 mb-4">Hearing Tests ({audiograms.length})</h3>
        {audiograms.length === 0 ? (
          <p className="text-slate-500 text-sm">No hearing tests recorded yet.</p>
        ) : (
          <div className="space-y-3">
            {audiograms.map((a) => (
              <div key={a.id} className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-900 capitalize">{a.test_type.replace('_', ' ')}</p>
                    <p className="text-xs text-slate-500">{new Date(a.created_at).toLocaleDateString()}</p>
                  </div>
                  <span className={`text-xs font-medium px-3 py-1 rounded-full ${
                    a.status === 'approved' ? 'bg-green-100 text-green-700' :
                    a.status === 'rejected' ? 'bg-red-100 text-red-700' :
                    'bg-amber-100 text-amber-700'
                  }`}>{a.status}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Prescriptions */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <h3 className="text-lg font-semibold text-slate-900 mb-4">Prescriptions ({prescriptions.length})</h3>
        {prescriptions.length === 0 ? (
          <p className="text-slate-500 text-sm">No prescriptions yet.</p>
        ) : (
          <div className="space-y-3">
            {prescriptions.map((p: any) => (
              <div key={p.id} className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{p.diagnosis || 'Prescription'}</p>
                    <SignatureBadge
                      documentType="prescription"
                      documentId={p.id}
                      compact={true}
                    />
                  </div>
                  <span className={`text-xs font-medium px-3 py-1 rounded-full flex-shrink-0 ml-2 ${
                    p.status === 'signed' ? 'bg-green-100 text-green-700' :
                    p.status === 'dispensed' ? 'bg-blue-100 text-blue-700' :
                    'bg-amber-100 text-amber-700'
                  }`}>{p.status}</span>
                </div>
                {p.medication && <p className="text-xs text-slate-600">Medication: {p.medication}</p>}
                {p.instructions && <p className="text-xs text-slate-500 mt-1">{p.instructions}</p>}
                <div className="flex items-center justify-between mt-2">
                  <p className="text-xs text-slate-400">{new Date(p.created_at).toLocaleDateString()}</p>
                  {(p.status === 'signed' || p.status === 'dispensed') && (
                    <SignatureBadge
                      documentType="prescription"
                      documentId={p.id}
                      showDetails={true}
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>


      {/* Ear Images */}
      {earImages.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">Ear Images ({earImages.length})</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {earImages.map((img) => (
              <div key={img.id} className="relative rounded-xl overflow-hidden border border-slate-200">
                <div className="aspect-square bg-slate-100">
                  <img src={img.image_url} alt={`${img.ear_side} ear`} className="w-full h-full object-cover" onError={(e) => { (e.target as HTMLImageElement).src = '/placeholder.svg'; }} />
                </div>
                <div className="absolute top-2 left-2">
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    img.ear_side === 'left' ? 'bg-blue-500 text-white' : 'bg-purple-500 text-white'
                  }`}>{img.ear_side === 'left' ? 'L' : 'R'}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default AppLayout;
