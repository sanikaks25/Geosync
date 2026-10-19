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
      <div className="flex h-96 items-center justify-center text-xs text-slate-400">
        <RefreshCw className="h-5 w-5 animate-spin mr-2 text-brand-400" /> Computing quality report from live records...
      </div>
    );
  }

  if (!report) {
    return (
      <div className="p-8 text-center text-slate-500 text-xs">
        Failed to compute quality report.
      </div>
    );
  }

  const { summary, issues_by_severity, issues_by_type, land_use_distribution } = report;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-emerald-400" />
            Cadastral Quality & Data Integrity Analytics
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Metrics computed from live PostGIS records and background validation jobs. Generated: {new Date(report.generated_at).toLocaleString()}
          </p>
        </div>

        <button
          onClick={fetchReport}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 border border-slate-700 hover:bg-slate-700 transition"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Recompute Analytics
        </button>
      </div>

      {/* Primary KPI Indicators */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800">
          <p className="text-xs text-slate-400 uppercase font-semibold">Total Evaluated Parcels</p>
          <p className="text-3xl font-extrabold text-white mt-2">{summary.total_parcels}</p>
          <p className="text-[11px] text-slate-500 mt-1">Canonical urban polygons</p>
        </div>

        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800">
          <p className="text-xs text-slate-400 uppercase font-semibold">Geometry Validity</p>
          <p className="text-3xl font-extrabold text-emerald-400 mt-2">{summary.geometry_validity_percent}%</p>
          <p className="text-[11px] text-slate-500 mt-1">ST_IsValid passed</p>
        </div>

        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800">
          <p className="text-xs text-slate-400 uppercase font-semibold">ID Completeness</p>
          <p className="text-3xl font-extrabold text-blue-400 mt-2">{summary.identifier_completeness_percent}%</p>
          <p className="text-[11px] text-slate-500 mt-1">Parcel code populated</p>
        </div>

        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800">
          <p className="text-xs text-slate-400 uppercase font-semibold">Area Reconciliation</p>
          <p className="text-3xl font-extrabold text-purple-400 mt-2">{summary.area_metrics_completeness_percent}%</p>
          <p className="text-[11px] text-slate-500 mt-1">Reported area matched</p>
        </div>
      </div>

      {/* Grid: Severities & Categories */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Severity Breakdown */}
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5 space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-400" />
            Quality Issues by Risk Severity
          </h3>
          <div className="space-y-3 text-xs">
            {Object.entries(issues_by_severity).map(([sev, count]) => {
              const numCount = Number(count);
              const color =
                sev === 'critical' ? 'bg-red-500' :
                sev === 'error' ? 'bg-red-400' :
                sev === 'warning' ? 'bg-amber-400' : 'bg-blue-400';
              return (
                <div key={sev} className="space-y-1">
                  <div className="flex justify-between text-slate-300">
                    <span className="capitalize font-medium">{sev}</span>
                    <span className="font-bold">{numCount}</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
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
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5 space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <PieChart className="h-4 w-4 text-brand-400" />
            Cadastral Land Use Distribution
          </h3>
          <div className="space-y-3 text-xs">
            {Object.entries(land_use_distribution || {}).map(([lu, count]) => {
              const numCount = Number(count);
              const pct = Math.round((numCount / Math.max(summary.total_parcels, 1)) * 100);
              return (
                <div key={lu} className="space-y-1">
                  <div className="flex justify-between text-slate-300">
                    <span className="font-medium">{lu}</span>
                    <span className="font-mono text-slate-400">{numCount} parcels ({pct}%)</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div className="h-full bg-brand-500" style={{ width: `${pct}%` }} />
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
