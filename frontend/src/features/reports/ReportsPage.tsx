import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  AlertTriangle,
  PieChart,
  RefreshCw,
  TrendingUp,
  Download,
  Calendar,
} from 'lucide-react';
import { api } from '../../api/client';

export const ReportsPage: React.FC = () => {
  const [report, setReport] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchReport = () => {
    setLoading(true);
    api.getQualityReport()
      .then(setReport)
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchReport();
  }, []);

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center text-xs text-slate-500 dark:text-slate-400">
        <RefreshCw className="h-5 w-5 animate-spin mr-2 text-blue-600" /> Computing report data from database...
      </div>
    );
  }

  if (!report) {
    return (
      <div className="p-8 text-center text-slate-500 text-xs">
        Failed to compute quality reports.
      </div>
    );
  }

  const { summary, issues_by_severity, issues_by_type, land_use_distribution } = report;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Reports
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Summary of data quality and land record completeness. Generated: {new Date(report.generated_at).toLocaleString()}
          </p>
        </div>

        <button
          onClick={fetchReport}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Recompute Reports</span>
        </button>
      </div>

      {/* Primary KPI Indicators */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <p className="text-xs text-slate-500 dark:text-slate-400 uppercase font-semibold">Total Evaluated Parcels</p>
          <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-2">{summary.total_parcels}</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Official parcel records</p>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <p className="text-xs text-slate-500 dark:text-slate-400 uppercase font-semibold">Geometry Validity</p>
          <p className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-2">{summary.geometry_validity_percent}%</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Valid polygon boundaries</p>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <p className="text-xs text-slate-500 dark:text-slate-400 uppercase font-semibold">Identifier Completeness</p>
          <p className="text-2xl font-extrabold text-blue-600 dark:text-blue-400 mt-2">{summary.identifier_completeness_percent}%</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Assigned parcel code</p>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <p className="text-xs text-slate-500 dark:text-slate-400 uppercase font-semibold">Area Reconciliation</p>
          <p className="text-2xl font-extrabold text-purple-600 dark:text-purple-400 mt-2">{summary.area_metrics_completeness_percent}%</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Reported area recorded</p>
        </div>
      </div>

      {/* Grid: Severities & Categories */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Severity Breakdown */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-500" />
            <span>Data Issues by Severity</span>
          </h3>
          <div className="space-y-3 text-xs">
            {Object.entries(issues_by_severity).map(([sev, count]) => {
              const numCount = Number(count);
              const color =
                sev === 'critical' ? 'bg-red-600' :
                sev === 'error' ? 'bg-red-500' :
                sev === 'warning' ? 'bg-amber-500' : 'bg-blue-600';
              return (
                <div key={sev} className="space-y-1">
                  <div className="flex justify-between text-slate-700 dark:text-slate-300">
                    <span className="capitalize font-medium">{sev}</span>
                    <span className="font-bold">{numCount}</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full ${color}`}
                      style={{ width: `${Math.min(100, (numCount / Math.max(summary.total_parcels, 1)) * 100)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Land Use Distribution */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <PieChart className="h-4 w-4 text-blue-600" />
            <span>Land Use Distribution</span>
          </h3>
          <div className="space-y-3 text-xs">
            {Object.entries(land_use_distribution || {}).map(([lu, count]) => {
              const numCount = Number(count);
              const pct = Math.round((numCount / Math.max(summary.total_parcels, 1)) * 100);
              return (
                <div key={lu} className="space-y-1">
                  <div className="flex justify-between text-slate-700 dark:text-slate-300">
                    <span className="font-medium">{lu}</span>
                    <span className="font-mono text-slate-500 dark:text-slate-400">{numCount} parcels ({pct}%)</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full bg-blue-600" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
