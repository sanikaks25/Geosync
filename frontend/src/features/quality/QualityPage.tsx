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
  X,
  FileText,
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
      .then((data) => setIssues(data || []))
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
        resolution_note: resolutionNote || `Status updated to ${newStatus}`,
      });
      alert(`Issue marked as ${newStatus}.`);
      setSelectedIssue(null);
      setResolutionNote('');
      fetchIssues();
    } catch (err: any) {
      alert(`Update error: ${err.message || 'Something went wrong. Please try again.'}`);
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Data Issues
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Review and resolve geometry errors, boundary overlaps, slivers, missing attributes, and area discrepancies.
          </p>
        </div>

        <button
          onClick={fetchIssues}
          disabled={loading}
          className="self-start sm:self-center p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition"
          title="Refresh issues"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin text-blue-600' : ''}`} />
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm text-xs">
        <div className="flex items-center gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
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
            className="rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="">All Severities</option>
            <option value="critical">Critical</option>
            <option value="error">Error</option>
            <option value="warning">Warning</option>
            <option value="info">Info</option>
          </select>
        </div>

        <span className="text-xs text-slate-500 dark:text-slate-400">
          Showing <strong>{issues.length}</strong> issues
        </span>
      </div>

      {/* Issues Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {issues.length === 0 ? (
          <div className="col-span-full py-16 text-center text-slate-500 dark:text-slate-400 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
            No data quality issues found matching current filters.
          </div>
        ) : (
          issues.map((issue) => (
            <div
              key={issue.id}
              onClick={() => setSelectedIssue(issue)}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 hover:border-slate-300 dark:hover:border-slate-700 transition cursor-pointer shadow-sm flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                  <span
                    className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded border ${
                      issue.severity === 'critical' || issue.severity === 'error'
                        ? 'bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800'
                        : issue.severity === 'warning'
                        ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800'
                        : 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-800'
                    }`}
                  >
                    {issue.severity}
                  </span>
                  <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 capitalize">
                    {issue.status.replace(/_/g, ' ')}
                  </span>
                </div>

                <h4 className="text-xs font-bold text-slate-900 dark:text-white mt-2">
                  {issue.title}
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 capitalize">
                  Category: {issue.issue_type.replace(/_/g, ' ')}
                </p>

                {issue.details && (
                  <div className="mt-2.5 p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50 text-[11px] font-mono text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700/60 overflow-x-auto">
                    {Object.entries(issue.details).slice(0, 3).map(([k, v]) => (
                      <div key={k} className="truncate">
                        <span className="text-slate-400">{k}:</span> {String(v)}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span>{new Date(issue.created_at).toLocaleDateString()}</span>
                <span className="text-blue-600 dark:text-blue-400 font-medium flex items-center gap-1">
                  <span>Review Issue</span>
                  <ArrowRight className="h-3 w-3" />
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Issue Resolution Modal */}
      {selectedIssue && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 sm:p-6 text-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Review Data Issue</h3>
              <button
                onClick={() => setSelectedIssue(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <p className="font-semibold text-slate-900 dark:text-slate-100 text-sm">{selectedIssue.title}</p>
              <p className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5">
                Type: {selectedIssue.issue_type.replace(/_/g, ' ')}
              </p>
            </div>

            {selectedIssue.details && (
              <pre className="p-3 rounded-lg bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 font-mono text-[11px] text-slate-800 dark:text-slate-200 overflow-x-auto">
                {JSON.stringify(selectedIssue.details, null, 2)}
              </pre>
            )}

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Resolution Note / Action Taken
              </label>
              <textarea
                rows={3}
                value={resolutionNote}
                onChange={(e) => setResolutionNote(e.target.value)}
                placeholder="Describe how the issue was verified or resolved (e.g. Field inspection confirmed valid boundary)..."
                className="w-full rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 p-2.5 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setSelectedIssue(null)}
                className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleUpdateStatus('dismissed')}
                disabled={isUpdating}
                className="px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition"
              >
                Dismiss Issue
              </button>
              <button
                type="button"
                onClick={() => handleUpdateStatus('resolved')}
                disabled={isUpdating}
                className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-sm transition"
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
