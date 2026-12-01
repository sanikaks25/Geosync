import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Database,
  Layers,
  AlertTriangle,
  GitMerge,
  FileCheck2,
  Upload,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Clock,
  RefreshCw,
  ExternalLink,
  BarChart3,
} from 'lucide-react';
import { api, DashboardSummary } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, hasPermission } = useAuth();
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDashboard = () => {
    setLoading(true);
    setError(null);
    api.getDashboardSummary()
      .then((res) => setData(res))
      .catch((err) => setError(err.message || 'Failed to load dashboard data.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          <p className="text-xs text-slate-500 dark:text-slate-400">Loading land record metrics...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/20 p-6 text-center">
        <AlertTriangle className="mx-auto h-8 w-8 text-red-600 dark:text-red-400" />
        <h3 className="mt-2 text-sm font-semibold text-red-900 dark:text-red-200">Something went wrong. Please try again.</h3>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{error || 'Unable to retrieve statistics.'}</p>
        <button
          onClick={fetchDashboard}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 px-3.5 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Dashboard
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Overview of cadastral parcels, uploaded datasets, matching review tasks, and data quality issues.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {hasPermission('dataset:upload') && (
            <button
              onClick={() => navigate('/datasets')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Upload Dataset</span>
            </button>
          )}
          <button
            onClick={fetchDashboard}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
            title="Refresh statistics"
            aria-label="Refresh dashboard"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Parcels */}
        <div
          onClick={() => navigate('/records')}
          className="cursor-pointer rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm hover:border-blue-400 dark:hover:border-blue-600 transition"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold uppercase tracking-wider">Total Parcels</span>
            <div className="p-1.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
              <Database className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-slate-900 dark:text-white">{data.total_parcels}</span>
            <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
              {data.quality_metrics.geometry_validity_percent}% Valid
            </span>
          </div>
          <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800/80 pt-2 flex items-center justify-between">
            <span>Canonical land records</span>
            <ArrowRight className="h-3 w-3 text-slate-400" />
          </p>
        </div>

        {/* Datasets */}
        <div
          onClick={() => navigate('/datasets')}
          className="cursor-pointer rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm hover:border-blue-400 dark:hover:border-blue-600 transition"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold uppercase tracking-wider">Datasets</span>
            <div className="p-1.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
              <Layers className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-slate-900 dark:text-white">{data.total_datasets}</span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">Active layers</span>
          </div>
          <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800/80 pt-2 flex items-center justify-between">
            <span>ID Completeness: {data.quality_metrics.identifier_completeness_percent}%</span>
            <ArrowRight className="h-3 w-3 text-slate-400" />
          </p>
        </div>

        {/* Records to Review */}
        <div
          onClick={() => navigate('/review')}
          className="cursor-pointer rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm hover:border-blue-400 dark:hover:border-blue-600 transition"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold uppercase tracking-wider">Records to Review</span>
            <div className="p-1.5 rounded-md bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400">
              <FileCheck2 className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-slate-900 dark:text-white">
              {data.pending_change_proposals + data.pending_match_candidates}
            </span>
            <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
              {data.pending_change_proposals} Proposals
            </span>
          </div>
          <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800/80 pt-2 flex items-center justify-between">
            <span>{data.pending_match_candidates} Match Candidates</span>
            <ArrowRight className="h-3 w-3 text-slate-400" />
          </p>
        </div>

        {/* Data Quality Issues */}
        <div
          onClick={() => navigate('/quality')}
          className="cursor-pointer rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm hover:border-blue-400 dark:hover:border-blue-600 transition"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold uppercase tracking-wider">Data Quality Issues</span>
            <div className="p-1.5 rounded-md bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-amber-600 dark:text-amber-400">
              {data.open_quality_issues}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">Open issues</span>
          </div>
          <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800/80 pt-2 flex items-center justify-between">
            <span>Requires review</span>
            <ArrowRight className="h-3 w-3 text-slate-400" />
          </p>
        </div>
      </div>

      {/* Main Grid: Processing Status & Quality Issues */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Processing Status */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Processing Status
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Recent dataset ingestion and geometry validation jobs
              </p>
            </div>
            <button
              onClick={() => navigate('/datasets')}
              className="text-xs text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 font-medium"
            >
              <span>View Datasets</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {(!data.recent_jobs || data.recent_jobs.length === 0) ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                No recent processing jobs found.
              </p>
            ) : (
              data.recent_jobs.slice(0, 4).map((job) => (
                <div key={job.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div className="space-y-0.5">
                    <p className="font-medium text-slate-800 dark:text-slate-200">
                      {job.job_type === 'dataset_ingestion' ? 'Dataset Ingestion' : job.job_type}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {job.created_at ? new Date(job.created_at).toLocaleString() : 'N/A'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                        job.status === 'completed'
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                          : job.status === 'running'
                          ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800'
                          : 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800'
                      }`}
                    >
                      {job.status}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                      {job.progress}%
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Data Quality Issues Summary */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Recent Data Issues
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Spatial discrepancies and missing attributes requiring action
              </p>
            </div>
            <button
              onClick={() => navigate('/quality')}
              className="text-xs text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 font-medium"
            >
              <span>View All Issues</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {(!data.recent_issues || data.recent_issues.length === 0) ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                No open quality issues found.
              </p>
            ) : (
              data.recent_issues.slice(0, 4).map((issue) => (
                <div key={issue.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div className="space-y-0.5 max-w-[70%]">
                    <p className="font-medium text-slate-800 dark:text-slate-200 truncate">
                      {issue.title}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Type: {issue.issue_type.replace(/_/g, ' ')}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                      issue.severity === 'critical' || issue.severity === 'error'
                        ? 'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-800'
                        : issue.severity === 'warning'
                        ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800'
                        : 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800'
                    }`}
                  >
                    {issue.severity}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Quick Action Hub */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-1">
          Land Record Operations
        </h2>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-4">
          Quick shortcuts to standard workflows
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          <button
            onClick={() => navigate('/matching')}
            className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-left transition flex items-center gap-3"
          >
            <div className="p-2 rounded-md bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400">
              <GitMerge className="h-4 w-4" />
            </div>
            <div>
              <p className="font-semibold text-slate-800 dark:text-slate-200">Find Matching Records</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Compare cadastre & tax</p>
            </div>
          </button>

          <button
            onClick={() => navigate('/reports')}
            className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-left transition flex items-center gap-3"
          >
            <div className="p-2 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
              <BarChart3 className="h-4 w-4" />
            </div>
            <div>
              <p className="font-semibold text-slate-800 dark:text-slate-200">View Reports</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Quality analytics</p>
            </div>
          </button>

          <button
            onClick={() => navigate('/exports')}
            className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-left transition flex items-center gap-3"
          >
            <div className="p-2 rounded-md bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
              <Database className="h-4 w-4" />
            </div>
            <div>
              <p className="font-semibold text-slate-800 dark:text-slate-200">Export Records</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Download GeoJSON / CSV</p>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};
