import React, { useEffect, useState } from 'react';
import {
  X,
  History,
  Edit3,
  CheckCircle2,
  FileCheck2,
  Building2,
  MapPin,
  Clock,
  Layers,
} from 'lucide-react';
import { api, Parcel } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

interface RecordDetailModalProps {
  parcel: Parcel | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdated: () => void;
}

export const RecordDetailModal: React.FC<RecordDetailModalProps> = ({
  parcel,
  isOpen,
  onClose,
  onUpdated,
}) => {
  const { hasPermission } = useAuth();
  const [activeTab, setActiveTab] = useState<'details' | 'edit' | 'history'>('details');
  const [versions, setVersions] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Edit state
  const [displayLabel, setDisplayLabel] = useState('');
  const [landUse, setLandUse] = useState('Residential');
  const [reportedArea, setReportedArea] = useState<number | ''>('');
  const [rationale, setRationale] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (parcel) {
      setDisplayLabel(parcel.display_label);
      setLandUse(parcel.land_use || 'Residential');
      setReportedArea(parcel.reported_area || '');
      // Fetch version history
      setLoadingHistory(true);
      api.getParcelVersions(parcel.id)
        .then(setVersions)
        .catch(console.error)
        .finally(() => setLoadingHistory(false));
    }
  }, [parcel]);

  if (!isOpen || !parcel) return null;

  const handleDirectEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await api.updateParcel(parcel.id, {
        display_label: displayLabel,
        land_use: landUse,
        reported_area: reportedArea ? Number(reportedArea) : null,
      });
      alert('Parcel updated successfully! A new immutable version was recorded.');
      onUpdated();
      onClose();
    } catch (err: any) {
      alert(`Edit error: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleProposeChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rationale) {
      alert('Please provide a justification / rationale for the change proposal.');
      return;
    }
    setIsSubmitting(true);
    try {
      await api.submitChangeProposal({
        canonical_type: 'parcel',
        canonical_id: parcel.id,
        proposed_patch: {
          display_label: displayLabel,
          land_use: landUse,
          reported_area: reportedArea ? Number(reportedArea) : null,
        },
        rationale,
      });
      alert('Change proposal submitted for Land-Record Officer review!');
      onUpdated();
      onClose();
    } catch (err: any) {
      alert(`Proposal error: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-850">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-brand-500/20 text-brand-300 border border-brand-500/30">
                {parcel.parcel_code || 'Cadastral Parcel'}
              </span>
              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">
                {parcel.status}
              </span>
            </div>
            <h3 className="text-base font-bold text-white mt-1.5">{parcel.display_label}</h3>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-800 bg-slate-900/80 px-6 gap-6 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('details')}
            className={`py-3 border-b-2 transition ${
              activeTab === 'details' ? 'border-brand-500 text-white' : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Attributes & Lineage
          </button>
          <button
            onClick={() => setActiveTab('edit')}
            className={`py-3 border-b-2 transition ${
              activeTab === 'edit' ? 'border-brand-500 text-white' : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Edit / Propose Change
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`py-3 border-b-2 transition flex items-center gap-1.5 ${
              activeTab === 'history' ? 'border-brand-500 text-white' : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <History className="h-3.5 w-3.5" /> Version History ({versions.length})
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 text-xs">
          {activeTab === 'details' && (
            <div className="space-y-5">
              {/* Metrics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-800/40 p-4 rounded-xl border border-slate-700/50">
                <div>
                  <p className="text-slate-500 text-[11px]">Land Use</p>
                  <p className="font-semibold text-slate-200 mt-0.5">{parcel.land_use || 'Residential'}</p>
                </div>
                <div>
                  <p className="text-slate-500 text-[11px]">Computed Area</p>
                  <p className="font-semibold text-slate-200 mt-0.5">{parcel.computed_area ? `${parcel.computed_area} m²` : 'N/A'}</p>
                </div>
                <div>
                  <p className="text-slate-500 text-[11px]">Reported Area</p>
                  <p className="font-semibold text-slate-200 mt-0.5">{parcel.reported_area ? `${parcel.reported_area} m²` : 'N/A'}</p>
                </div>
                <div>
                  <p className="text-slate-500 text-[11px]">Admin Zone</p>
                  <p className="font-semibold text-slate-200 mt-0.5">{parcel.administrative_area_id || 'Ward-04'}</p>
                </div>
              </div>

              {/* Linked Municipal Property Ledgers */}
              <div>
                <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 text-brand-400" />
                  Linked Municipal Property Records
                </h4>
                {parcel.property_records && parcel.property_records.length > 0 ? (
                  <div className="space-y-2">
                    {parcel.property_records.map((pr: any) => (
                      <div key={pr.id} className="p-3 rounded-lg bg-slate-800/50 border border-slate-700/60">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-200">{pr.external_property_id}</span>
                          <span className="text-[10px] text-slate-400">{pr.record_type}</span>
                        </div>
                        <p className="text-slate-400 text-[11px] mt-1">{pr.address_text}</p>
                        <p className="text-slate-500 text-[10px] mt-0.5">Authority: {pr.source_authority || 'Municipal Tax Department'}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-500 italic p-3 rounded-lg bg-slate-800/30">No external property records linked.</p>
                )}
              </div>

              {/* Provenance & Geometry Info */}
              <div>
                <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-emerald-400" />
                  Spatial Reference & Geometry
                </h4>
                <div className="p-3 rounded-lg bg-slate-800/30 border border-slate-700/40 text-slate-400 text-[11px] font-mono leading-relaxed">
                  SRID: EPSG:4326 (WGS 84)<br />
                  Updated at: {new Date(parcel.updated_at).toLocaleString()}<br />
                  Internal Identity: {parcel.id}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'edit' && (
            <div className="space-y-4">
              <div className="p-3 rounded-xl bg-brand-950/30 border border-brand-800/40 text-brand-300 text-xs">
                Edit authorized attributes. If direct edit permission is available, changes will be immediately committed with a new immutable version snapshot. Otherwise, changes are submitted as a reviewable proposal.
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Display Label</label>
                  <input
                    type="text"
                    value={displayLabel}
                    onChange={(e) => setDisplayLabel(e.target.value)}
                    className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2 text-xs text-slate-100"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Land Use</label>
                    <select
                      value={landUse}
                      onChange={(e) => setLandUse(e.target.value)}
                      className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2 text-xs text-slate-100"
                    >
                      <option value="Residential">Residential</option>
                      <option value="Commercial">Commercial</option>
                      <option value="Mixed">Mixed</option>
                      <option value="Civic/Public">Civic/Public</option>
                      <option value="Industrial">Industrial</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Reported Area (m²)</label>
                    <input
                      type="number"
                      value={reportedArea}
                      onChange={(e) => setReportedArea(e.target.value ? Number(e.target.value) : '')}
                      className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2 text-xs text-slate-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Change Rationale / Justification</label>
                  <textarea
                    rows={2}
                    value={rationale}
                    onChange={(e) => setRationale(e.target.value)}
                    placeholder="e.g. Field survey confirmed updated commercial status..."
                    className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2 text-xs text-slate-100 placeholder-slate-500"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={handleProposeChange}
                  disabled={isSubmitting}
                  className="rounded-xl bg-purple-600 px-4 py-2 text-xs font-semibold text-white shadow hover:bg-purple-500"
                >
                  Submit Change Proposal
                </button>
                {hasPermission('parcel:edit') && (
                  <button
                    type="button"
                    onClick={handleDirectEdit}
                    disabled={isSubmitting}
                    className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white shadow hover:bg-brand-500"
                  >
                    Direct Save & Version
                  </button>
                )}
              </div>
            </div>
          )}

          {activeTab === 'history' && (
            <div className="space-y-3">
              {loadingHistory ? (
                <p className="text-center py-6 text-slate-500">Loading version lineage...</p>
              ) : versions.length === 0 ? (
                <p className="text-center py-6 text-slate-500">No previous version snapshots found.</p>
              ) : (
                versions.map((ver) => (
                  <div key={ver.id} className="p-3 rounded-lg bg-slate-800/40 border border-slate-700/60 flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-200">Version {ver.version_number}</span>
                        <span className="text-[10px] text-slate-500">{new Date(ver.created_at).toLocaleString()}</span>
                      </div>
                      <p className="text-slate-400 text-xs mt-1">{ver.change_summary || 'Snapshot update'}</p>
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-400">
                      ID: {ver.id.slice(0, 8)}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
