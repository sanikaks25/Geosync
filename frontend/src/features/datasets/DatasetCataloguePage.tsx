import React, { useEffect, useState } from 'react';
import {
  Layers,
  Search,
  Filter,
  Upload,
  RefreshCw,
  Archive,
  Play,
  FileCheck2,
  Calendar,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { api, Dataset } from '../../api/client';
import { UploadModal } from './UploadModal';
import { useAuth } from '../../context/AuthContext';

export const DatasetCataloguePage: React.FC = () => {
  const { hasPermission } = useAuth();
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  const fetchDatasets = () => {
    setLoading(true);
    api.getDatasets({ page, page_size: 20, search, status: statusFilter || undefined })
      .then((res) => {
        setDatasets(res.items);
        setTotal(res.total);
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchDatasets();
  }, [page, search, statusFilter]);

  const handleProcess = async (id: string) => {
    try {
      await api.processDataset(id);
      fetchDatasets();
    } catch (err: any) {
      alert(`Processing error: ${err.message}`);
    }
  };

  const handleArchive = async (id: string) => {
    if (!window.confirm('Are you sure you want to archive this dataset?')) return;
    try {
      await api.archiveDataset(id);
      fetchDatasets();
    } catch (err: any) {
      alert(`Archive error: ${err.message}`);
    }
  };

  return (
    <div className="space-y-5">
      {/* Page Title & Ingest Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            <Layers className="h-5 w-5 text-brand-400" />
            Dataset Catalogue & Ingestion Lifecycle
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Registered multi-source spatial files, schema inspection, CRS parameters, and lineage.
          </p>
        </div>

        {hasPermission('dataset:upload') && (
          <button
            onClick={() => setShowUploadModal(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-brand-600/30 hover:bg-brand-500 transition"
          >
            <Upload className="h-4 w-4" /> Ingest New Dataset
          </button>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-slate-900 border border-slate-800">
        <div className="flex items-center gap-2 w-full sm:w-80 relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by dataset name or source..."
            className="w-full rounded-lg bg-slate-800 border border-slate-700 pl-9 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:ring-1 focus:ring-brand-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-slate-400" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg bg-slate-800 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200"
          >
            <option value="">All Statuses</option>
            <option value="ready">Ready (Published)</option>
            <option value="review_required">Review Required</option>
            <option value="needs_mapping">Needs Field Mapping</option>
            <option value="validating">Validating</option>
            <option value="uploaded">Uploaded</option>
          </select>

          <button
            onClick={fetchDatasets}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
            title="Refresh"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-brand-400' : ''}`} />
          </button>
        </div>
      </div>

      {/* Datasets Table */}
      <div className="rounded-xl border border-slate-800 bg-slate-900 overflow-hidden shadow-xl">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-800 bg-slate-850/80 text-slate-400 uppercase text-[10px] font-semibold tracking-wider">
              <th className="py-3 px-4">Dataset Name & Source</th>
              <th className="py-3 px-4">Type</th>
              <th className="py-3 px-4">Features</th>
              <th className="py-3 px-4">CRS (Src / Tgt)</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Imported</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {datasets.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-slate-500">
                  {loading ? 'Loading datasets...' : 'No datasets registered yet. Click Ingest New Dataset to upload.'}
                </td>
              </tr>
            ) : (
              datasets.map((ds) => (
                <tr key={ds.id} className="hover:bg-slate-800/40 transition">
                  <td className="py-3 px-4">
                    <p className="font-semibold text-slate-100">{ds.name}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">{ds.source_name}</p>
                  </td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded-full bg-slate-800 text-[10px] text-slate-300 border border-slate-700 capitalize">
                      {ds.data_type.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono font-medium text-slate-200">
                    {ds.feature_count}
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px] text-slate-400">
                    <span className="text-slate-300">{ds.source_crs || 'Auto'}</span> &rarr; {ds.target_crs}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        ds.status === 'ready'
                          ? 'bg-emerald-950/60 text-emerald-400 border-emerald-800'
                          : ds.status === 'review_required'
                          ? 'bg-amber-950/60 text-amber-400 border-amber-800'
                          : ds.status === 'needs_mapping'
                          ? 'bg-blue-950/60 text-blue-400 border-blue-800'
                          : 'bg-slate-800 text-slate-400 border-slate-700'
                      }`}
                    >
                      {ds.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-400 text-[11px]">
                    {new Date(ds.created_at).toLocaleDateString()}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      {hasPermission('dataset:process') && (
                        <button
                          onClick={() => handleProcess(ds.id)}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white"
                          title="Reprocess / Publish"
                        >
                          <Play className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {hasPermission('dataset:delete') && (
                        <button
                          onClick={() => handleArchive(ds.id)}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-red-900/40 text-slate-400 hover:text-red-300"
                          title="Archive"
                        >
                          <Archive className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <UploadModal
        isOpen={showUploadModal}
        onClose={() => setShowUploadModal(false)}
        onSuccess={() => {
          setShowUploadModal(false);
          fetchDatasets();
        }}
      />
    </div>
  );
};
