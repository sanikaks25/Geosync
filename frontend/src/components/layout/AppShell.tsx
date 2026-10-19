import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Map as MapIcon,
  Database,
  Layers,
  FileCheck2,
  GitMerge,
  AlertTriangle,
  BarChart3,
  Download,
  ShieldCheck,
  Bell,
  LogOut,
  ChevronDown,
  User as UserIcon,
  Search,
  ExternalLink,
  CheckCircle2,
  Clock,
  Radio,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../api/client';

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout, hasPermission } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    api.getNotifications()
      .then((data) => {
        setNotifications(data);
        setUnreadCount(data.filter((n) => !n.read_at).length);
      })
      .catch(() => {});
  }, [location.pathname]);

  const navItems = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard, perm: 'dashboard:view' },
    { name: 'Interactive Map', path: '/map', icon: MapIcon, perm: 'map:view' },
    { name: 'Parcel Records', path: '/records', icon: Database, perm: 'parcel:view' },
    { name: 'Review Queue', path: '/review', icon: FileCheck2, perm: 'change:submit' },
    { name: 'Candidate Matching', path: '/matching', icon: GitMerge, perm: 'matching:view' },
    { name: 'Dataset Catalogue', path: '/datasets', icon: Layers, perm: 'dataset:view' },
    { name: 'Data Quality', path: '/quality', icon: AlertTriangle, perm: 'issue:view' },
    { name: 'Quality Reports', path: '/reports', icon: BarChart3, perm: 'report:view' },
    { name: 'Data Exports', path: '/exports', icon: Download, perm: 'export:view' },
    { name: 'Administration', path: '/admin', icon: ShieldCheck, perm: 'user:manage' },
  ];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const roleColor = (role?: string) => {
    switch (role) {
      case 'Administrator': return 'bg-purple-900/60 text-purple-300 border-purple-700/60';
      case 'Land-Record Officer': return 'bg-blue-900/60 text-blue-300 border-blue-700/60';
      case 'GIS Analyst': return 'bg-emerald-900/60 text-emerald-300 border-emerald-700/60';
      case 'Surveyor': return 'bg-amber-900/60 text-amber-300 border-amber-700/60';
      default: return 'bg-slate-800 text-slate-300 border-slate-700';
    }
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-950 text-slate-100">
      {/* Sidebar */}
      <aside className="w-64 flex-shrink-0 flex flex-col bg-slate-900 border-r border-slate-800">
        {/* Brand */}
        <div className="h-16 flex items-center px-6 gap-3 border-b border-slate-800 bg-slate-900/90">
          <div className="h-9 w-9 rounded-lg bg-gradient-to-tr from-brand-600 to-indigo-500 flex items-center justify-center shadow-lg shadow-brand-500/20">
            <Radio className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-white flex items-center gap-1.5">
              GeoSync
              <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-brand-500/20 text-brand-400 border border-brand-500/30">Core</span>
            </h1>
            <p className="text-[11px] text-slate-400 truncate">Urban Cadastre Platform</p>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const isPermitted = hasPermission(item.perm);
            if (!isPermitted) return null;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150 ${
                    isActive
                      ? 'bg-brand-600 text-white shadow-md shadow-brand-600/30 font-semibold'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60'
                  }`
                }
              >
                <item.icon className="h-4 w-4 flex-shrink-0" />
                <span>{item.name}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* System Status Footnote */}
        <div className="p-4 border-t border-slate-800/80 bg-slate-900/50">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span className="flex items-center gap-1.5 font-medium">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              Engine: PostGIS 3.4
            </span>
            <span className="text-[11px] font-mono text-slate-500">EPSG:4326</span>
          </div>
          <div className="text-[11px] text-slate-500 leading-tight">
            Decision support workspace; not legal title registry.
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Bar */}
        <header className="h-16 flex items-center justify-between px-6 border-b border-slate-800 bg-slate-900/80 backdrop-blur z-20">
          <div className="flex items-center gap-3">
            <span className="text-xs uppercase tracking-wider text-slate-400 font-semibold">Active Study Area:</span>
            <div className="flex items-center gap-2 px-2.5 py-1 rounded-md bg-slate-800/80 border border-slate-700/80 text-xs font-medium text-slate-200">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-400" />
              Urban Ward 04 Cadastre
            </div>
            <span className="text-xs text-slate-500 hidden sm:inline">• Target CRS: EPSG:4326</span>
          </div>

          <div className="flex items-center gap-4">
            {/* Notifications */}
            <div className="relative">
              <button
                onClick={() => setShowNotifications(!showNotifications)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition relative"
                title="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-brand-500 ring-2 ring-slate-900" />
                )}
              </button>

              {showNotifications && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl bg-slate-850 border border-slate-700 shadow-2xl p-3 z-50 animate-in fade-in zoom-in-95">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-700 mb-2">
                    <span className="text-xs font-semibold text-slate-200">Notifications ({unreadCount})</span>
                    <button
                      onClick={() => setUnreadCount(0)}
                      className="text-[11px] text-brand-400 hover:underline"
                    >
                      Clear all
                    </button>
                  </div>
                  <div className="max-h-64 overflow-y-auto space-y-2">
                    {notifications.length === 0 ? (
                      <p className="text-xs text-slate-500 py-3 text-center">No notifications</p>
                    ) : (
                      notifications.slice(0, 5).map((n) => (
                        <div key={n.id} className="p-2 rounded bg-slate-800/70 text-xs border border-slate-700/50">
                          <p className="font-medium text-slate-200">{n.title}</p>
                          <p className="text-slate-400 text-[11px] mt-0.5">{n.body}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Profile & Role Tag */}
            <div className="flex items-center gap-3 pl-3 border-l border-slate-800">
              <div className="flex flex-col text-right">
                <span className="text-xs font-semibold text-slate-200">{user?.display_name || 'User'}</span>
                <span className={`text-[10px] font-medium px-1.5 py-0.2 rounded border self-end mt-0.5 ${roleColor(user?.roles?.[0])}`}>
                  {user?.roles?.[0] || 'Viewer'}
                </span>
              </div>

              <button
                onClick={handleLogout}
                className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Viewport Content */}
        <main className="flex-1 overflow-y-auto bg-slate-950 p-6">
          {children}
        </main>
      </div>
    </div>
  );
};
