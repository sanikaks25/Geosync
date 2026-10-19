import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Radio, Lock, Mail, AlertTriangle, ArrowRight, ShieldCheck, UserCheck } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await api.login({ email, password });
      login(res.access_token, {
        id: res.user_id,
        email: res.email,
        display_name: res.display_name,
        is_active: true,
        created_at: new Date().toISOString(),
        roles: res.roles,
        permissions: res.permissions,
      });
      navigate('/');
    } catch (err: any) {
      setError(err.message || 'Invalid email or password');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLogin = (demoEmail: string, demoPass: string) => {
    setEmail(demoEmail);
    setPassword(demoPass);
    // Auto submit
    setLoading(true);
    setError(null);
    api.login({ email: demoEmail, password: demoPass })
      .then((res) => {
        login(res.access_token, {
          id: res.user_id,
          email: res.email,
          display_name: res.display_name,
          is_active: true,
          created_at: new Date().toISOString(),
          roles: res.roles,
          permissions: res.permissions,
        });
        navigate('/');
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  const demoAccounts = [
    { role: 'Administrator', email: 'admin@geosync.local', pass: 'GeoSyncAdmin2026!', desc: 'Full administration, security & audit' },
    { role: 'Land-Record Officer', email: 'officer@geosync.local', pass: 'GeoSyncOfficer2026!', desc: 'Approve proposals & match candidates' },
    { role: 'GIS Analyst', email: 'analyst@geosync.local', pass: 'GeoSyncAnalyst2026!', desc: 'Ingest datasets, CRS mapping & spatial analytics' },
    { role: 'Surveyor', email: 'surveyor@geosync.local', pass: 'GeoSyncSurveyor2026!', desc: 'Submit field surveys & propose changes' },
    { role: 'Read-Only Viewer', email: 'viewer@geosync.local', pass: 'GeoSyncViewer2026!', desc: 'Inspect published records and map layers' },
  ];

  return (
    <div className="min-h-screen w-screen flex items-center justify-center bg-slate-950 p-4 relative overflow-hidden">
      {/* Decorative ambient gradients */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-brand-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-purple-600/10 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md space-y-6 relative z-10">
        {/* Brand Logo & Header */}
        <div className="text-center space-y-2">
          <div className="h-12 w-12 rounded-2xl bg-gradient-to-tr from-brand-600 to-indigo-500 mx-auto flex items-center justify-center shadow-xl shadow-brand-500/25">
            <Radio className="h-6 w-6 text-white" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-white">GeoSync</h1>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            Multi-Source Geospatial Data Integration & Urban Record Management Platform
          </p>
        </div>

        {/* Login Card */}
        <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-6 shadow-2xl backdrop-blur-sm space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-950/40 border border-red-800/60 text-xs text-red-300 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-red-400 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Email Address</label>
              <div className="relative">
                <Mail className="h-4 w-4 text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="officer@geosync.local"
                  className="w-full rounded-xl bg-slate-800 border border-slate-700 pl-9 pr-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:ring-1 focus:ring-brand-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Password</label>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full rounded-xl bg-slate-800 border border-slate-700 pl-9 pr-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:ring-1 focus:ring-brand-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white font-semibold text-xs shadow-lg shadow-brand-600/30 transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? 'Authenticating...' : 'Sign in to Workspace'}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </form>

          {/* Quick Demo Accounts Switcher */}
          <div className="pt-3 border-t border-slate-800/80 space-y-2">
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider text-center">
              Quick Switch Role (Demo Accounts):
            </p>
            <div className="grid grid-cols-1 gap-1.5">
              {demoAccounts.map((acc) => (
                <button
                  key={acc.role}
                  type="button"
                  onClick={() => handleQuickLogin(acc.email, acc.pass)}
                  className="w-full p-2 rounded-lg bg-slate-800/60 hover:bg-slate-800 border border-slate-700/60 text-left text-xs transition flex items-center justify-between group"
                >
                  <div>
                    <span className="font-semibold text-slate-200 group-hover:text-brand-300 transition">
                      {acc.role}
                    </span>
                    <span className="text-[10px] text-slate-400 block">{acc.desc}</span>
                  </div>
                  <span className="text-[10px] font-mono text-slate-500 group-hover:text-slate-300">
                    Auto-login &rarr;
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Legal Disclaimer */}
        <p className="text-[11px] text-slate-500 text-center leading-relaxed">
          GeoSync is an informational evidence-based spatial reconciliation platform. It does not independently establish official legal ownership.
        </p>
      </div>
    </div>
  );
};
