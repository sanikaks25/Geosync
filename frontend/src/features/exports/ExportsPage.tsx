import React, { useState } from 'react';
import {
  Download,
  FileText,
  MapPin,
  CheckCircle2,
  Clock,
  RefreshCw,
  ExternalLink,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

export const ExportsPage: React.FC = () => {
  const { hasPermission } = useAuth();
  const [format, setFormat] = useState<'geojson' | 'csv'>('geojson');
  const [landUse, setLandUse] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [exportHistory, setExportHistory] = useState<any[]>([]);
  const [isExporting, setIsExporting] = useState(false);

  const handleExport = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsExporting(true);
    try {
      const filters: any = {};
      if (landUse) filters.land_use = landUse;
      if (statusFilter) filters.status = statusFilter;

      const res = await api.createExport(format, filters);
      setExportHistory((prev) => [res, ...prev]);

      // Direct download trigger
      const downloadUrl = api.getExportDownloadUrl(res.id);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.setAttribute('download', `geosync_export.${format}`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      alert(`Export completed. Your download has started.`);
    } catch (err: any) {
      alert(`Export failed: ${err.message || 'Something went wrong. Please try again.'}`);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="pb-1 border-b border-slate-200 dark:border-slate-800">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Exports
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Export filtered cadastral parcels and property attributes in standard interchange formats (GeoJSON WGS 84 or tabular CSV).
        </p>
      </div>

      {/* Export Form */}
      <form onSubmit={handleExport} className="p-5 sm:p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 shadow-sm">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">Generate Data Export</h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Target Format</label>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as any)}
              className="w-full rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 px-3 py-2 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="geojson">GeoJSON FeatureCollection (WGS 84)</option>
              <option value="csv">CSV (Attributes + Centroids)</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Filter by Land Use</label>
            <select
              value={landUse}
              onChange={(e) => setLandUse(e.target.value)}
              className="w-full rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 px-3 py-2 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="">All Land Uses</option>
              <option value="Residential">Residential</option>
              <option value="Commercial">Commercial</option>
              <option value="Mixed">Mixed</option>
              <option value="Civic/Public">Civic/Public</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Filter by Status</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 px-3 py-2 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="">All Statuses</option>
              <option value="approved">Approved</option>
              <option value="pending_review">Pending Review</option>
              <option value="draft">Draft</option>
            </select>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-end">
          <button
            type="submit"
            disabled={isExporting}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50 transition"
          >
            <Download className="h-4 w-4" />
            <span>{isExporting ? 'Generating Export...' : `Download ${format.toUpperCase()}`}</span>
          </button>
        </div>
      </form>

      {/* Export History List */}
      <div className="p-5 sm:p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 shadow-sm">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">Recent Exports in Session</h2>
        {exportHistory.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">No export files generated in this session yet.</p>
        ) : (
          <div className="space-y-2">
            {exportHistory.map((exp) => (
              <div key={exp.id} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-800 dark:text-slate-200 uppercase">{exp.format} Export</span>
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">{exp.status}</span>
                  </div>
                  <p className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5 font-mono">
                    ID: {exp.id.slice(0, 10)}... • {new Date(exp.created_at).toLocaleTimeString()}
                  </p>
                </div>
                <a
                  href={api.getExportDownloadUrl(exp.id)}
                  download
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-700 hover:bg-slate-50 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 text-xs font-medium flex items-center gap-1.5 transition"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download</span>
                </a>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
