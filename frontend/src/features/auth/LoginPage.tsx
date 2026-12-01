import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Landmark, Lock, Mail, AlertTriangle, ArrowRight, ShieldCheck, UserCheck } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { ThemeToggle } from '../../components/layout/ThemeToggle';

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
      setError(err.message || 'Invalid email or password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLogin = (demoEmail: string, demoPass: string) => {
    setEmail(demoEmail);
    setPassword(demoPass);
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
      .catch((err) => setError(err.message || 'Login failed. Please try again.'))
      .finally(() => setLoading(false));
  };

  const demoAccounts = [
    {
      role: 'Administrator',
      email: 'admin@geosync.local',
      pass: 'GeoSyncAdmin2026!',
      desc: 'System governance, user accounts, and audit log',
      badge: 'Admin',
    },
    {
      role: 'Land-Record Officer',
      email: 'officer@geosync.local',
      pass: 'GeoSyncOfficer2026!',
      desc: 'Review and approve record matches and change proposals',
      badge: 'Officer',
    },
    {
      role: 'GIS Analyst',
      email: 'analyst@geosync.local',
      pass: 'GeoSyncAnalyst2026!',
      desc: 'Upload datasets, coordinate systems, and data quality',
      badge: 'Analyst',
    },
    {
      role: 'Surveyor',
      email: 'surveyor@geosync.local',
      pass: 'GeoSyncSurveyor2026!',
      desc: 'Field surveys and proposed parcel boundary updates',
      badge: 'Surveyor',
    },
    {
      role: 'Viewer',
      email: 'viewer@geosync.local',
      pass: 'GeoSyncViewer2026!',
      desc: 'Read-only access to published parcels and maps',
      badge: 'Viewer',
    },
  ];

  return (
    <div className="min-h-screen w-screen flex flex-col justify-between bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 p-4 sm:p-6 transition-colors">
      {/* Top Header with Theme Switcher */}
      <div className="w-full max-w-5xl mx-auto flex items-center justify-between py-2">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-sm">
            <Landmark className="h-4 w-4" />
          </div>
          <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
            GeoSync Land Records
          </span>
        </div>
        <ThemeToggle variant="segmented" />
      </div>

      {/* Main Content Area */}
      <div className="w-full max-w-5xl mx-auto my-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center py-6">
        {/* Left Side: System Information */}
        <div className="lg:col-span-6 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs font-medium">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Municipal Land Information System</span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">
            Integrated Land Records & Spatial Workspace
          </h1>

          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            A unified municipal workspace to view, match, and manage land parcels, survey boundaries, and property registers with complete audit tracking and human review.
          </p>

          {/* Quick Demo Access Header */}
          <div className="pt-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
              Demonstration Accounts (Click any role to test):
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {demoAccounts.map((account) => (
                <button
                  key={account.role}
                  type="button"
                  onClick={() => handleQuickLogin(account.email, account.pass)}
                  className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-400 dark:hover:border-blue-600 text-left transition shadow-sm group"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition">
                      {account.role}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                      Sign in
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-1">
                    {account.desc}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Side: Sign-In Form */}
        <div className="lg:col-span-6 max-w-md w-full mx-auto">
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm">
            <div className="mb-6">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Sign In
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Enter your municipal account credentials to continue.
              </p>
            </div>

            {error && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300 flex items-start gap-2.5">
                <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="officer@geosync.local"
                    className="w-full rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold text-xs transition shadow-sm flex items-center justify-center gap-2 mt-2"
              >
                {loading ? (
                  <>
                    <div className="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Footer Notice */}
      <div className="w-full max-w-5xl mx-auto py-3 text-center border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
        GeoSync Land Record Management • PostGIS Spatial Database • Municipal Decision Support Workspace
      </div>
    </div>
  );
};
