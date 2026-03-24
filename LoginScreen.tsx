import React, { useState } from 'react';
import { useAppContext } from '@/contexts/AppContext';
import { useLogoContext } from '@/contexts/LogoContext';
import { Eye, EyeOff, LogIn, Ear, UserPlus, ArrowRight, Shield, Users, DollarSign, Building2 } from 'lucide-react';

const HERO_URL = 'https://d64gsuwffb70l.cloudfront.net/69c24ef0bb5c4f6f2ff0213d_1774341997949_0736bbc7.jpg';

const LoginScreen: React.FC = () => {
  const { login, signup } = useAppContext();
  const { logoUrl } = useLogoContext();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email || !password) {
      setError('Please fill in all fields');
      return;
    }
    setLoading(true);
    const success = await login(email, password);
    if (!success) {
      setError('Invalid email or password');
    }
    setLoading(false);
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!fullName || !email || !password) {
      setError('Please fill in all required fields');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }
    setLoading(true);
    const success = await signup(fullName, email, phone, password);
    if (!success) {
      setError('Sign up failed. Please try again.');
    }
    setLoading(false);
  };

  const quickLogin = async (email: string) => {
    setEmail(email);
    setPassword('zahdip2026');
    setLoading(true);
    await login(email, 'zahdip2026');
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex">
      {/* Left Panel - Hero Image */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url(${HERO_URL})` }}
        />
        <div className="absolute inset-0 bg-gradient-to-br from-teal-900/80 via-teal-800/70 to-cyan-900/80" />
        <div className="relative z-10 flex flex-col justify-between p-12 text-white">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-14 h-14 rounded-xl overflow-hidden border-2 border-white/30 bg-white/10 backdrop-blur-sm flex items-center justify-center p-1">
                <img src={logoUrl} alt="ZAHDIP" className="max-w-full max-h-full object-contain" />
              </div>
              <div>
                <h2 className="text-xl font-bold tracking-tight">ZAHDIP</h2>
                <p className="text-xs text-teal-200 opacity-80">Smart Hear Care v11.0</p>
              </div>
            </div>
          </div>
          <div className="space-y-6">
            <div>
              <h1 className="text-4xl xl:text-5xl font-bold leading-tight">
                Smart Hearing.<br />
                <span className="text-amber-400">Changing Lives.</span>
              </h1>
              <p className="mt-4 text-lg text-teal-100 max-w-md leading-relaxed">
                Zambia Hearing Disability Improvement Project — A complete digital platform for hearing healthcare, staff management, and governance.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4 max-w-md">
              {[
                { label: 'Clinical Care', icon: <Ear className="w-6 h-6" />, desc: 'Screening & Treatment' },
                { label: 'Staff Management', icon: <Users className="w-6 h-6" />, desc: 'Attendance & Tasks' },
                { label: 'Financial System', icon: <DollarSign className="w-6 h-6" />, desc: 'Cashbook & Payroll' },
                { label: 'Board Governance', icon: <Building2 className="w-6 h-6" />, desc: 'Meetings & Compliance' },
              ].map((item) => (
                <div key={item.label} className="bg-white/10 backdrop-blur-sm rounded-lg p-3 border border-white/10">
                  <div className="text-teal-200 mb-1">{item.icon}</div>
                  <p className="text-sm font-medium">{item.label}</p>
                  <p className="text-[10px] text-teal-300 mt-0.5">{item.desc}</p>
                </div>
              ))}
            </div>
            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/10 max-w-md">
              <div className="flex items-center gap-2 mb-2">
                <Shield className="w-5 h-5 text-amber-400" />
                <span className="text-sm font-semibold text-amber-300">Auto-Classification</span>
              </div>
              <p className="text-xs text-teal-200 leading-relaxed">
                Sign up with your email or phone number. Staff members are automatically recognized and given appropriate access. All other users are registered as clients.
              </p>
            </div>
          </div>
          <p className="text-xs text-teal-300 opacity-60">
            &copy; 2026 ZAHDIP. All rights reserved. Version 11.0
          </p>
        </div>
      </div>

      {/* Right Panel - Login/Signup Form */}
      <div className="flex-1 flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 p-6">
        <div className="w-full max-w-md">
          {/* Mobile Logo */}
          <div className="lg:hidden flex items-center justify-center gap-3 mb-8">
            <div className="w-16 h-16 rounded-xl overflow-hidden shadow-lg border border-slate-100 bg-white flex items-center justify-center p-1">
              <img src={logoUrl} alt="ZAHDIP" className="max-w-full max-h-full object-contain" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-teal-800">ZAHDIP</h2>
              <p className="text-xs text-teal-600">Smart Hearing. Changing Lives.</p>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-8">
            {/* Mode Toggle */}
            <div className="flex gap-1 bg-slate-100 p-1 rounded-xl mb-6">
              <button
                onClick={() => { setMode('login'); setError(''); }}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all ${
                  mode === 'login' ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                <LogIn className="w-4 h-4" /> Sign In
              </button>
              <button
                onClick={() => { setMode('signup'); setError(''); }}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all ${
                  mode === 'signup' ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                <UserPlus className="w-4 h-4" /> Sign Up
              </button>
            </div>

            <div className="text-center mb-6">
              <div className="inline-flex items-center justify-center w-14 h-14 bg-teal-50 rounded-2xl mb-3 overflow-hidden p-1">
                <img src={logoUrl} alt="ZAHDIP" className="max-w-full max-h-full object-contain" />
              </div>
              <h1 className="text-2xl font-bold text-slate-900">
                {mode === 'login' ? 'Welcome Back' : 'Create Account'}
              </h1>
              <p className="text-slate-500 mt-1 text-sm">
                {mode === 'login' 
                  ? 'Sign in to your ZAHDIP account' 
                  : 'Your role is automatically assigned'}
              </p>
            </div>

            {mode === 'login' ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Email Address</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none transition-all text-slate-900 placeholder:text-slate-400"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Password</label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none transition-all text-slate-900 placeholder:text-slate-400 pr-12"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </div>

                {error && (
                  <div className="bg-red-50 text-red-700 text-sm px-4 py-3 rounded-xl border border-red-200">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-gradient-to-r from-teal-600 to-teal-700 hover:from-teal-700 hover:to-teal-800 text-white py-3.5 rounded-xl font-semibold flex items-center justify-center gap-2 transition-all shadow-lg shadow-teal-500/25 disabled:opacity-50"
                >
                  {loading ? (
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <>
                      <LogIn className="w-5 h-5" />
                      Sign In
                    </>
                  )}
                </button>
              </form>
            ) : (
              <form onSubmit={handleSignup} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Full Name *</label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none transition-all text-slate-900 placeholder:text-slate-400"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Email Address *</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none transition-all text-slate-900 placeholder:text-slate-400"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Phone Number</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+260 9XX XXX XXX"
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none transition-all text-slate-900 placeholder:text-slate-400"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Password *</label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min. 6 characters"
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none transition-all text-slate-900 placeholder:text-slate-400 pr-12"
                      required
                      minLength={6}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </div>

                {/* Auto-classification notice */}
                <div className="bg-teal-50 border border-teal-200 rounded-xl p-3">
                  <div className="flex items-start gap-2">
                    <Shield className="w-4 h-4 text-teal-600 flex-shrink-0 mt-0.5" />
                    <p className="text-xs text-teal-700 leading-relaxed">
                      <span className="font-semibold">Auto-Classification:</span> Your role will be automatically determined. 
                      Staff members are recognized by their registered email or phone number. 
                      All other users are registered as clients.
                    </p>
                  </div>
                </div>

                {error && (
                  <div className="bg-red-50 text-red-700 text-sm px-4 py-3 rounded-xl border border-red-200">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-gradient-to-r from-teal-600 to-teal-700 hover:from-teal-700 hover:to-teal-800 text-white py-3.5 rounded-xl font-semibold flex items-center justify-center gap-2 transition-all shadow-lg shadow-teal-500/25 disabled:opacity-50"
                >
                  {loading ? (
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <>
                      <UserPlus className="w-5 h-5" />
                      Create Account
                    </>
                  )}
                </button>
              </form>
            )}

            {/* Quick Login for Demo */}
            <div className="mt-6 pt-6 border-t border-slate-100">
              <p className="text-xs text-slate-400 text-center mb-3">Quick Demo Login</p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { name: 'CEO', email: 'kingstone@zahdip.org', color: 'bg-teal-50 text-teal-700 hover:bg-teal-100' },
                  { name: 'CFO', email: 'cfo@zahdip.org', color: 'bg-amber-50 text-amber-700 hover:bg-amber-100' },
                  { name: 'Program Mgr', email: 'ruth@zahdip.org', color: 'bg-purple-50 text-purple-700 hover:bg-purple-100' },
                  { name: 'Assistant', email: 'alphar@zahdip.org', color: 'bg-blue-50 text-blue-700 hover:bg-blue-100' },
                  { name: 'Technician', email: 'sinoya@zahdip.org', color: 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100' },
                ].map((u) => (
                  <button
                    key={u.email}
                    onClick={() => quickLogin(u.email)}
                    disabled={loading}
                    className={`${u.color} px-3 py-2 rounded-lg text-xs font-medium transition-colors border border-transparent`}
                  >
                    {u.name}
                  </button>
                ))}
              </div>
              <p className="text-xs text-slate-400 text-center mt-3">Password: zahdip2026</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginScreen;
