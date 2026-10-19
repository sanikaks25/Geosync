import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Filter,
  RefreshCw,
  Search,
  UserCheck,
  ShieldAlert,
  ArrowRight,
  SlidersHorizontal,
} from 'lucide-react';
import { api, QualityIssue } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

export const QualityPage: React.FC = () => {
  const { hasPermission } = useAuth();
  const [issues, setIssues] = useState<QualityIssue[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [selectedIssue, setSelectedIssue] = useState<QualityIssue | null>(null);
  const [resolutionNote, setResolutionNote] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  const fetchIssues = () => {
    setLoading(true);
    api.getQualityIssues({
      status: statusFilter || undefined,
      severity: severityFilter || undefined,
    })
      .then(setIssues)
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchIssues();
  }, [statusFilter, severityFilter]);

  const handleUpdateStatus = async (newStatus: string) => {
    if (!selectedIssue) return;
    setIsUpdating(true);
    try {
      await api.updateQualityIssue(selectedIssue.id, {
        status: newStatus,
        resolution_note: resolutionNote || `Status changed to ${newStatus}`,
      });
      alert(`Issue updated to ${newStatus}`);
      setSelectedIssue(null);
      setResolutionNote('');
      fetchIssues();
    } catch (err: any) {
      alert(`Update error: ${err.message}`);
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-400" />
            Data Quality & Spatial Anomaly Resolution
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Detected geometry invalidities, slivers, boundary overlaps, missing attributes, and area discrepancies.
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs">
        <div className="flex items-center gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg bg-slate-800 border border-slate-700 px-3 py-1.5 text-xs text-slate-200"
          >
            <option value="">All Statuses</option>
            <option value="open">Open</option>
            <option value="assigned">Assigned</option>
            <option value="in_review">In Review</option>
            <option value="resolved">Resolved</option>
            <option value="dismissed">Dismissed</option>
          </select>

          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="rounded-lg bg-slate-800 border border-slate-700 px-3 py-1.5 text-xs text-slate-200"
          >
            <option value="">All Severities</option>
            <option value="critical">Critical</option>
            <option value="error">Error</option>
            <option value="warning">Warning</option>
            <option value="info">Info</option>
          </select>
        </div>

        <button
          onClick={fetchIssues}
          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Issues Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {issues.length === 0 ? (
          <div className="col-span-full py-16 text-center text-slate-500 text-xs rounded-xl border border-slate-800 bg-slate-900">
            No quality issues matching filters.
          </div>
        ) : (
          issues.map((issue) => (
            <div
              key={issue.id}
              onClick={() => setSelectedIssue(issue)}
              className="rounded-xl border border-slate-800 bg-slate-900 p-4 space-y-3 hover:border-slate-700 transition cursor-pointer shadow-lg flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
                  <span
                    className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                      issue.severity === 'critical'
                        ? 'bg-red-950 text-red-300 border border-red-800'
                        : issue.severity === 'error'
                        ? 'bg-red-950/70 text-red-400 border border-red-800/80'
                        : issue.severity === 'warning'
                        ? 'bg-amber-950 text-amber-300 border border-amber-800'
                        : 'bg-blue-950 text-blue-300 border border-blue-800'
                    }`}
                  >
                    {issue.severity}
                  </span>
                  <span className="text-[10px] text-slate-400 capitalize">{issue.status}</span>
                </div>

                <h4 className="text-xs font-bold text-slate-100 mt-2">{issue.title}</h4>
                <p className="text-[11px] text-slate-400 mt-1 capitalize">
                  Category: {issue.issue_type.replace('_', ' ')}
                </p>

                {issue.details && (
                  <div className="mt-2.5 p-2 rounded-lg bg-slate-950 text-[11px] font-mono text-slate-300 border border-slate-800 overflow-x-auto">
                    {Object.entries(issue.details).slice(0, 3).map(([k, v]) => (
                      <div key={k} className="truncate">
                        <span className="text-slate-500">{k}:</span> {String(v)}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-slate-800/60 flex items-center justify-between text-[11px] text-slate-500">
                <span>{new Date(issue.created_at).toLocaleDateString()}</span>
                <span className="text-brand-400 font-medium flex items-center gap-1">
                  Manage <ArrowRight className="h-3 w-3" />
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Issue Resolution Modal */}
      {selectedIssue && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl p-6 text-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-sm font-bold text-white">Resolve Quality Issue</h3>
              <button
                onClick={() => setSelectedIssue(null)}
                className="text-slate-400 hover:text-white text-lg"
              >
                &times;
              </button>
            </div>

            <div>
              <p className="font-semibold text-slate-200">{selectedIssue.title}</p>
              <p className="text-slate-400 text-[11px] mt-0.5">Type: {selectedIssue.issue_type}</p>
            </div>

            {selectedIssue.details && (
              <pre className="p-3 rounded-xl bg-slate-950 border border-slate-800 font-mono text-[11px] text-amber-300 overflow-x-auto">
                {JSON.stringify(selectedIssue.details, null, 2)}
              </pre>
            )}

            <div>
              <label className="block font-semibold text-slate-300 mb-1">Resolution Note / Audit Rationale</label>
              <textarea
                rows={3}
                value={resolutionNote}
                onChange={(e) => setResolutionNote(e.target.value)}
                placeholder="e.g. Cadastral boundary surveyed on site and adjusted to eliminate sliver."
                className="w-full rounded-xl bg-slate-800 border border-slate-700 p-2.5 text-xs text-slate-100 placeholder-slate-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                onClick={() => setSelectedIssue(null)}
                className="px-4 py-2 rounded-xl text-slate-400 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                onClick={() => handleUpdateStatus('dismissed')}
                disabled={isUpdating}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
              >
                Dismiss Issue
              </button>
              <button
                onClick={() => handleUpdateStatus('resolved')}
                disabled={isUpdating}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold shadow"
              >
                Mark as Resolved
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
