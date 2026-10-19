import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Users,
  Activity,
  Settings as SettingsIcon,
  UserPlus,
  RefreshCw,
  Search,
  CheckCircle2,
  XCircle,
  Key,
} from 'lucide-react';
import { api, User } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

export const AdminPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'users' | 'audit' | 'settings'>('users');
  const [users, setUsers] = useState<User[]>([]);
  const [auditEvents, setAuditEvents] = useState<any[]>([]);
  const [settings, setSettings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // New user form modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState('Read-Only Viewer');

  const fetchUsers = () => {
    setLoading(true);
    api.getUsers()
      .then(setUsers)
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  const fetchAudit = () => {
    setLoading(true);
    api.getAuditEvents(100)
      .then(setAuditEvents)
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  const fetchSettings = () => {
    setLoading(true);
    api.getSettings()
      .then(setSettings)
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (activeTab === 'users') fetchUsers();
    else if (activeTab === 'audit') fetchAudit();
    else if (activeTab === 'settings') fetchSettings();
  }, [activeTab]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createUser({
        email: newEmail,
        display_name: newDisplayName,
        password: newPassword,
        roles: [newRole],
      });
      alert('User created successfully!');
      setShowCreateModal(false);
      setNewEmail('');
      setNewDisplayName('');
      setNewPassword('');
      fetchUsers();
    } catch (err: any) {
      alert(`User creation error: ${err.message}`);
    }
  };

  const handleToggleUser = async (u: User) => {
    try {
      await api.updateUser(u.id, { is_active: !u.is_active });
      fetchUsers();
    } catch (err: any) {
      alert(`Update error: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-purple-400" />
            System Administration & Governance
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            User directory, server-enforced RBAC roles, immutable audit trail, and spatial configuration.
          </p>
        </div>

        {activeTab === 'users' && (
          <button
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-purple-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-purple-600/30 hover:bg-purple-500 transition"
          >
            <UserPlus className="h-4 w-4" /> Add User Account
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-800 gap-6 text-xs font-semibold">
        <button
          onClick={() => setActiveTab('users')}
          className={`py-2.5 border-b-2 flex items-center gap-2 transition ${
            activeTab === 'users' ? 'border-purple-500 text-white' : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Users className="h-4 w-4" /> User Management ({users.length})
        </button>
        <button
          onClick={() => setActiveTab('audit')}
          className={`py-2.5 border-b-2 flex items-center gap-2 transition ${
            activeTab === 'audit' ? 'border-purple-500 text-white' : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Activity className="h-4 w-4" /> Immutable Audit Logs ({auditEvents.length})
        </button>
        <button
          onClick={() => setActiveTab('settings')}
          className={`py-2.5 border-b-2 flex items-center gap-2 transition ${
            activeTab === 'settings' ? 'border-purple-500 text-white' : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <SettingsIcon className="h-4 w-4" /> CRS & System Settings
        </button>
      </div>

      {/* Tab: Users */}
      {activeTab === 'users' && (
        <div className="rounded-xl border border-slate-800 bg-slate-900 overflow-hidden shadow-xl">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-850 text-slate-400 uppercase text-[10px] font-semibold">
                <th className="py-3 px-4">Display Name & Email</th>
                <th className="py-3 px-4">Assigned Roles</th>
                <th className="py-3 px-4">Account Status</th>
                <th className="py-3 px-4">Last Login</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-800/40 transition">
                  <td className="py-3 px-4">
                    <p className="font-semibold text-slate-200">{u.display_name}</p>
                    <p className="text-[11px] text-slate-400 font-mono">{u.email}</p>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex flex-wrap gap-1">
                      {u.roles.map((r) => (
                        <span key={r} className="px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-[10px] text-slate-300">
                          {r}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        u.is_active
                          ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800'
                          : 'bg-red-950/60 text-red-300 border-red-800'
                      }`}
                    >
                      {u.is_active ? 'Active' : 'Disabled'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-400 text-[11px]">
                    {u.last_login_at ? new Date(u.last_login_at).toLocaleString() : 'Never'}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={() => handleToggleUser(u)}
                      className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-300"
                    >
                      {u.is_active ? 'Disable' : 'Enable'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab: Audit Log */}
      {activeTab === 'audit' && (
        <div className="rounded-xl border border-slate-800 bg-slate-900 overflow-hidden shadow-xl">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-850 text-slate-400 uppercase text-[10px] font-semibold">
                <th className="py-3 px-4">Timestamp (UTC)</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Resource</th>
                <th className="py-3 px-4">Outcome</th>
                <th className="py-3 px-4">Redacted IP Hash</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono text-[11px]">
              {auditEvents.map((evt) => (
                <tr key={evt.id} className="hover:bg-slate-800/40 transition">
                  <td className="py-2.5 px-4 text-slate-400">
                    {new Date(evt.created_at).toISOString()}
                  </td>
                  <td className="py-2.5 px-4 font-semibold text-brand-300">
                    {evt.action}
                  </td>
                  <td className="py-2.5 px-4 text-slate-300">
                    {evt.resource_type} {evt.resource_id ? `(${evt.resource_id.slice(0, 8)})` : ''}
                  </td>
                  <td className="py-2.5 px-4">
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded ${
                        evt.outcome === 'success' || evt.outcome === 'approved'
                          ? 'bg-emerald-950 text-emerald-400'
                          : 'bg-red-950 text-red-400'
                      }`}
                    >
                      {evt.outcome}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-slate-500">
                    {evt.ip_hash_or_redacted || 'internal'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab: Settings */}
      {activeTab === 'settings' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {settings.map((s) => (
            <div key={s.key} className="p-5 rounded-xl border border-slate-800 bg-slate-900 space-y-2 text-xs">
              <span className="font-mono text-purple-400 font-semibold">{s.key}</span>
              <pre className="p-3 rounded-lg bg-slate-950 text-slate-300 font-mono text-[11px] overflow-x-auto border border-slate-800">
                {JSON.stringify(s.value_json, null, 2)}
              </pre>
              <p className="text-[10px] text-slate-500">
                Last updated: {new Date(s.updated_at).toLocaleString()}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Create User Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <form onSubmit={handleCreateUser} className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl p-6 text-xs space-y-4">
            <h3 className="text-sm font-bold text-white">Create New User Account</h3>

            <div>
              <label className="block font-semibold text-slate-300 mb-1">Email Address</label>
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="user@geosync.local"
                className="w-full rounded-xl bg-slate-800 border border-slate-700 p-2 text-slate-100"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-300 mb-1">Display Name</label>
              <input
                type="text"
                required
                value={newDisplayName}
                onChange={(e) => setNewDisplayName(e.target.value)}
                placeholder="Full Name"
                className="w-full rounded-xl bg-slate-800 border border-slate-700 p-2 text-slate-100"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-300 mb-1">Password</label>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full rounded-xl bg-slate-800 border border-slate-700 p-2 text-slate-100"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-300 mb-1">Assign Initial Role</label>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value)}
                className="w-full rounded-xl bg-slate-800 border border-slate-700 p-2 text-slate-100"
              >
                <option value="Administrator">Administrator (Full Access)</option>
                <option value="Land-Record Officer">Land-Record Officer (Review & Approve)</option>
                <option value="GIS Analyst">GIS Analyst (Ingestion & Spatial)</option>
                <option value="Surveyor">Surveyor (Field Observation & Proposals)</option>
                <option value="Read-Only Viewer">Read-Only Viewer</option>
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 rounded-xl text-slate-400 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold shadow"
              >
                Create Account
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
