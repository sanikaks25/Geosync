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

      alert(`Export generated successfully! Download has started.`);
    } catch (err: any) {
      alert(`Export failed: ${err.message}`);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
          <Download className="h-5 w-5 text-brand-400" />
          Cadastral Data Export Center
        </h2>
        <p className="text-xs text-slate-400 mt-1">
          Export filtered cadastral parcels and property attributes in standard interchange formats (RFC 7946 GeoJSON or tabular CSV).
        </p>
      </div>

      {/* Export Form */}
      <form onSubmit={handleExport} className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4 shadow-xl">
        <h3 className="text-sm font-bold text-white">Generate Custom Data Export</h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-300 mb-1">Target Format</label>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as any)}
              className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2 text-slate-100"
            >
              <option value="geojson">GeoJSON FeatureCollection (WGS 84)</option>
              <option value="csv">CSV (Attributes + Centroids)</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-300 mb-1">Filter by Land Use</label>
            <select
              value={landUse}
              onChange={(e) => setLandUse(e.target.value)}
              className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2 text-slate-100"
            >
              <option value="">All Land Uses</option>
              <option value="Residential">Residential</option>
              <option value="Commercial">Commercial</option>
              <option value="Mixed">Mixed</option>
              <option value="Civic/Public">Civic/Public</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-300 mb-1">Filter by Status</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2 text-slate-100"
            >
              <option value="">All Statuses</option>
              <option value="approved">Approved</option>
              <option value="pending_review">Pending Review</option>
              <option value="draft">Draft</option>
            </select>
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={isExporting}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-xs font-semibold text-white shadow-lg shadow-brand-600/30 hover:bg-brand-500 disabled:opacity-50 transition"
          >
            <Download className="h-4 w-4" />
            {isExporting ? 'Generating Export...' : `Export ${format.toUpperCase()}`}
          </button>
        </div>
      </form>

      {/* Export History List */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
        <h3 className="text-sm font-bold text-white">Recent Export Jobs in Session</h3>
        {exportHistory.length === 0 ? (
          <p className="text-xs text-slate-500 py-4 text-center">No export files generated in this session yet.</p>
        ) : (
          <div className="space-y-2">
            {exportHistory.map((exp) => (
              <div key={exp.id} className="p-3 rounded-xl bg-slate-800/50 border border-slate-700 flex items-center justify-between text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-200 uppercase">{exp.format} Export</span>
                    <span className="text-[10px] text-emerald-400 font-semibold">{exp.status}</span>
                  </div>
                  <p className="text-slate-400 text-[11px] mt-0.5 font-mono">
                    ID: {exp.id.slice(0, 10)}... • {new Date(exp.created_at).toLocaleTimeString()}
                  </p>
                </div>
                <a
                  href={api.getExportDownloadUrl(exp.id)}
                  download
                  className="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200 text-xs font-medium flex items-center gap-1.5"
                >
                  <Download className="h-3.5 w-3.5" /> Download
                </a>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
