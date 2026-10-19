import React, { useEffect, useState } from 'react';
import {
  Database,
  Search,
  Filter,
  RefreshCw,
  Eye,
  ChevronLeft,
  ChevronRight,
  Building,
} from 'lucide-react';
import { api, Parcel } from '../../api/client';
import { RecordDetailModal } from './RecordDetailModal';

export const RecordsPage: React.FC = () => {
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [landUse, setLandUse] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  const [selectedParcel, setSelectedParcel] = useState<Parcel | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);

  const fetchParcels = () => {
    setLoading(true);
    api.getParcels({
      page,
      page_size: 20,
      search: search || undefined,
      land_use: landUse || undefined,
      status: statusFilter || undefined,
    })
      .then((res) => {
        setParcels(res.items);
        setTotal(res.total);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchParcels();
  }, [page, search, landUse, statusFilter]);

  const totalPages = Math.ceil(total / 20) || 1;

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            <Database className="h-5 w-5 text-brand-400" />
            Cadastral Parcels & Property Records
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Curated canonical records with lineage to original source features and municipal tax registers.
          </p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-slate-900 border border-slate-800 shadow">
        <div className="flex items-center gap-2 w-full sm:w-80 relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by code, title or address..."
            className="w-full rounded-lg bg-slate-800 border border-slate-700 pl-9 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:ring-1 focus:ring-brand-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-slate-400" />
          <select
            value={landUse}
            onChange={(e) => setLandUse(e.target.value)}
            className="rounded-lg bg-slate-800 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200"
          >
            <option value="">All Land Uses</option>
            <option value="Residential">Residential</option>
            <option value="Commercial">Commercial</option>
            <option value="Mixed">Mixed</option>
            <option value="Civic/Public">Civic/Public</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg bg-slate-800 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200"
          >
            <option value="">All Statuses</option>
            <option value="approved">Approved</option>
            <option value="pending_review">Pending Review</option>
            <option value="draft">Draft</option>
          </select>

          <button
            onClick={fetchParcels}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
            title="Refresh"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-brand-400' : ''}`} />
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-slate-800 bg-slate-900 overflow-hidden shadow-xl">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-800 bg-slate-850/80 text-slate-400 uppercase text-[10px] font-semibold tracking-wider">
              <th className="py-3 px-4">Parcel Code</th>
              <th className="py-3 px-4">Display Label</th>
              <th className="py-3 px-4">Land Use</th>
              <th className="py-3 px-4">Computed / Reported Area</th>
              <th className="py-3 px-4">Municipal Address</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {parcels.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-slate-500">
                  {loading ? 'Loading records...' : 'No parcel records matching filters.'}
                </td>
              </tr>
            ) : (
              parcels.map((p) => (
                <tr
                  key={p.id}
                  onClick={() => {
                    setSelectedParcel(p);
                    setShowDetailModal(true);
                  }}
                  className="hover:bg-slate-800/40 transition cursor-pointer"
                >
                  <td className="py-3 px-4 font-mono font-medium text-brand-400">
                    {p.parcel_code || 'P-PENDING'}
                  </td>
                  <td className="py-3 px-4 font-semibold text-slate-100">
                    {p.display_label}
                  </td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded-full bg-slate-800 text-[10px] text-slate-300 border border-slate-700">
                      {p.land_use || 'Residential'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-300">
                    {p.computed_area ? `${p.computed_area} m²` : 'N/A'}
                    {p.reported_area && p.reported_area !== p.computed_area ? (
                      <span className="text-slate-500 text-[11px] block">
                        (rep: {p.reported_area} m²)
                      </span>
                    ) : null}
                  </td>
                  <td className="py-3 px-4 text-slate-400 text-[11px] truncate max-w-xs">
                    {p.property_records?.[0]?.address_text || `${p.display_label}, Ward 04`}
                  </td>
                  <td className="py-3 px-4">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-950/60 text-emerald-400 border border-emerald-800 capitalize">
                      {p.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedParcel(p);
                        setShowDetailModal(true);
                      }}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-brand-600 hover:text-white text-slate-300 transition"
                      title="Inspect record & version history"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {/* Pagination Footer */}
        <div className="p-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400 bg-slate-850/50">
          <span>Showing {parcels.length} of {total} records</span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-300"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span>Page {page} of {totalPages}</span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-300"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <RecordDetailModal
        parcel={selectedParcel}
        isOpen={showDetailModal}
        onClose={() => setShowDetailModal(false)}
        onUpdated={fetchParcels}
      />
    </div>
  );
};
