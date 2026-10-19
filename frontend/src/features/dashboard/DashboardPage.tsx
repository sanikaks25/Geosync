import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Database,
  Layers,
  AlertTriangle,
  GitMerge,
  FileCheck2,
  MapPin,
  TrendingUp,
  Upload,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Clock,
  RefreshCw,
} from 'lucide-react';
import { api, DashboardSummary } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDashboard = () => {
    setLoading(true);
    setError(null);
    api.getDashboardSummary()
      .then((res) => setData(res))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
          <p className="text-sm text-slate-400">Loading live cadastral metrics...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-xl border border-red-800/50 bg-red-950/20 p-6 text-center">
        <AlertTriangle className="mx-auto h-8 w-8 text-red-400" />
        <h3 className="mt-2 text-base font-semibold text-red-300">Failed to load dashboard data</h3>
        <p className="mt-1 text-sm text-slate-400">{error || 'Unknown error'}</p>
        <button
          onClick={fetchDashboard}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-slate-800 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Try again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-slate-900 via-brand-950/40 to-slate-900 p-6 border border-slate-800/80 shadow-xl">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">System Operational</span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-white mt-1">
              Urban Record Integration Workspace
            </h2>
            <p className="text-sm text-slate-400 mt-1 max-w-2xl">
              Harmonizing cadastral boundaries, municipal tax ledgers, and field surveys into an explainable, auditable spatial model.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/map')}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-brand-600/30 hover:bg-brand-500 transition"
            >
              <MapPin className="h-4 w-4" /> Open Live Map
            </button>
            <button
              onClick={() => navigate('/datasets')}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-200 border border-slate-700 hover:bg-slate-700 transition"
            >
              <Upload className="h-4 w-4" /> Ingest Dataset
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Parcels */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 backdrop-blur hover:border-slate-700 transition">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium uppercase tracking-wider">Canonical Parcels</span>
            <div className="p-2 rounded-lg bg-blue-500/10 text-blue-400">
              <Database className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-white">{data.total_parcels}</span>
            <span className="text-xs text-emerald-400 font-medium">PostGIS Persisted</span>
          </div>
          <div className="mt-3 text-xs text-slate-500 flex items-center justify-between border-t border-slate-800/60 pt-2">
            <span>Geometry validity:</span>
            <span className="font-semibold text-slate-300">{data.quality_metrics.geometry_validity_percent}%</span>
          </div>
        </div>

        {/* Datasets */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 backdrop-blur hover:border-slate-700 transition">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium uppercase tracking-wider">Active Datasets</span>
            <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-400">
              <Layers className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-white">{data.total_datasets}</span>
            <span className="text-xs text-slate-400 font-medium">Multi-source</span>
          </div>
          <div className="mt-3 text-xs text-slate-500 flex items-center justify-between border-t border-slate-800/60 pt-2">
            <span>ID Completeness:</span>
            <span className="font-semibold text-slate-300">{data.quality_metrics.identifier_completeness_percent}%</span>
          </div>
        </div>

        {/* Open Quality Issues */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 backdrop-blur hover:border-slate-700 transition">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium uppercase tracking-wider">Open Quality Issues</span>
            <div className="p-2 rounded-lg bg-amber-500/10 text-amber-400">
              <AlertTriangle className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-amber-400">{data.open_quality_issues}</span>
            <span className="text-xs text-amber-500/80 font-medium">Actionable</span>
          </div>
          <div className="mt-3 text-xs text-slate-500 flex items-center justify-between border-t border-slate-800/60 pt-2">
            <span>Critical / Overlap:</span>
            <span className="font-semibold text-slate-300">Flagged for review</span>
          </div>
        </div>

        {/* Pending Match Candidates */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 backdrop-blur hover:border-slate-700 transition">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium uppercase tracking-wider">Candidate Matches</span>
            <div className="p-2 rounded-lg bg-purple-500/10 text-purple-400">
              <GitMerge className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-white">{data.pending_match_candidates}</span>
            <span className="text-xs text-purple-400 font-medium">Explainable</span>
          </div>
          <div className="mt-3 text-xs text-slate-500 flex items-center justify-between border-t border-slate-800/60 pt-2">
            <span>No automatic merge:</span>
            <span className="font-semibold text-slate-300">Human in the loop</span>
          </div>
        </div>
      </div>

      {/* Main Grid: Jobs and Recent Quality Issues */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Jobs Table */}
        <div className="lg:col-span-2 rounded-xl border border-slate-800 bg-slate-900/60 p-5">
          <div className="flex items-center justify-between pb-4 border-b border-slate-800">
            <div>
              <h3 className="text-sm font-semibold text-white">Recent Ingestion & Spatial Jobs</h3>
              <p className="text-xs text-slate-400">Asynchronous processing timeline</p>
            </div>
            <button
              onClick={() => navigate('/datasets')}
              className="text-xs font-medium text-brand-400 hover:text-brand-300 flex items-center gap-1"
            >
              View catalogue <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-4 divide-y divide-slate-800">
            {data.recent_jobs.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">No recent processing jobs.</p>
            ) : (
              data.recent_jobs.map((job) => (
                <div key={job.id} className="py-3 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-slate-800 text-slate-300">
                      <Clock className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-200 capitalize">
                        {job.job_type} Job
                      </p>
                      <p className="text-[11px] text-slate-400 font-mono">
                        {job.id.slice(0, 8)}... • {new Date(job.created_at).toLocaleTimeString()}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    {job.counts && job.counts.total ? (
                      <span className="text-xs text-slate-400">
                        {job.counts.valid || 0} / {job.counts.total} valid
                      </span>
                    ) : null}

                    <span
                      className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${
                        job.status === 'succeeded'
                          ? 'bg-emerald-950/60 text-emerald-400 border-emerald-800'
                          : job.status === 'succeeded_with_warnings'
                          ? 'bg-amber-950/60 text-amber-400 border-amber-800'
                          : job.status === 'running'
                          ? 'bg-blue-950/60 text-blue-400 border-blue-800 animate-pulse'
                          : 'bg-red-950/60 text-red-400 border-red-800'
                      }`}
                    >
                      {job.status}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Quality Issues Queue Snippet */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div>
                <h3 className="text-sm font-semibold text-white">Quality Discrepancies</h3>
                <p className="text-xs text-slate-400">Pending review & resolution</p>
              </div>
              <button
                onClick={() => navigate('/quality')}
                className="text-xs font-medium text-amber-400 hover:text-amber-300 flex items-center gap-1"
              >
                Inspect <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {data.recent_issues.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  <CheckCircle2 className="mx-auto h-6 w-6 text-emerald-500 mb-1" />
                  No open quality issues
                </div>
              ) : (
                data.recent_issues.map((issue) => (
                  <div
                    key={issue.id}
                    onClick={() => navigate('/quality')}
                    className="p-3 rounded-lg bg-slate-800/50 border border-slate-700/60 hover:border-slate-600 transition cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-[10px] uppercase font-bold px-1.5 py-0.5 rounded ${
                          issue.severity === 'critical'
                            ? 'bg-red-900/80 text-red-200'
                            : issue.severity === 'error'
                            ? 'bg-red-950 text-red-300'
                            : issue.severity === 'warning'
                            ? 'bg-amber-950 text-amber-300'
                            : 'bg-blue-950 text-blue-300'
                        }`}
                      >
                        {issue.severity}
                      </span>
                      <span className="text-[10px] text-slate-500 capitalize">{issue.issue_type.replace('_', ' ')}</span>
                    </div>
                    <p className="text-xs font-medium text-slate-200 mt-1.5 truncate">{issue.title}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="mt-6 pt-3 border-t border-slate-800/80">
            <button
              onClick={() => navigate('/matching')}
              className="w-full py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-300 flex items-center justify-center gap-2 transition"
            >
              <GitMerge className="h-3.5 w-3.5 text-purple-400" />
              Review {data.pending_match_candidates} Candidate Links
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
