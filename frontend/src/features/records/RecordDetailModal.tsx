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
  Save,
  Send,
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
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    if (parcel) {
      setDisplayLabel(parcel.display_label || '');
      setLandUse(parcel.land_use || 'Residential');
      setReportedArea(parcel.reported_area || '');
      setNotification(null);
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
    setNotification(null);
    try {
      await api.updateParcel(parcel.id, {
        display_label: displayLabel,
        land_use: landUse,
        reported_area: reportedArea ? Number(reportedArea) : null,
      });
      setNotification({
        type: 'success',
        message: 'Parcel record updated successfully. A new version was recorded.',
      });
      onUpdated();
      setTimeout(() => {
        onClose();
      }, 1200);
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err.message || 'Failed to update parcel record.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleProposeChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rationale.trim()) {
      setNotification({
        type: 'error',
        message: 'Please provide a clear justification for the proposed change.',
      });
      return;
    }
    setIsSubmitting(true);
    setNotification(null);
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
      setNotification({
        type: 'success',
        message: 'Change proposal submitted for Land-Record Officer review.',
      });
      onUpdated();
      setTimeout(() => {
        onClose();
      }, 1200);
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err.message || 'Failed to submit proposal.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/80 dark:bg-slate-850">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                {parcel.parcel_code || 'Cadastral Parcel'}
              </span>
              <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                {parcel.status}
              </span>
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mt-1.5">{parcel.display_label}</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 gap-6 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('details')}
            className={`py-3 border-b-2 transition ${
              activeTab === 'details'
                ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            Attributes & Details
          </button>
          <button
            onClick={() => setActiveTab('edit')}
            className={`py-3 border-b-2 transition ${
              activeTab === 'edit'
                ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            Edit / Propose Change
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`py-3 border-b-2 transition flex items-center gap-1.5 ${
              activeTab === 'history'
                ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <History className="h-3.5 w-3.5" /> Version History ({versions.length})
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 text-xs">
          {notification && (
            <div
              className={`mb-4 p-3 rounded-lg border text-xs flex items-center gap-2 ${
                notification.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                  : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-800 dark:text-red-300'
              }`}
            >
              <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
              <span>{notification.message}</span>
            </div>
          )}

          {activeTab === 'details' && (
            <div className="space-y-5">
              {/* Metrics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-700/60">
                <div>
                  <p className="text-slate-500 dark:text-slate-400 text-[11px]">Land Use</p>
                  <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">{parcel.land_use || 'Residential'}</p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400 text-[11px]">Computed Area</p>
                  <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">{parcel.computed_area ? `${parcel.computed_area.toLocaleString()} m²` : 'N/A'}</p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400 text-[11px]">Reported Area</p>
                  <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">{parcel.reported_area ? `${parcel.reported_area.toLocaleString()} m²` : 'N/A'}</p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400 text-[11px]">Admin Zone</p>
                  <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">{parcel.administrative_area_id || 'Ward 04'}</p>
                </div>
              </div>

              {/* Linked Property Records */}
              <div>
                <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  Linked Municipal Property Records
                </h4>
                {parcel.property_records && parcel.property_records.length > 0 ? (
                  <div className="space-y-2">
                    {parcel.property_records.map((pr: any) => (
                      <div key={pr.id} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-800 dark:text-slate-200">{pr.external_property_id}</span>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400">{pr.record_type}</span>
                        </div>
                        <p className="text-slate-600 dark:text-slate-400 text-[11px] mt-1">{pr.address_text}</p>
                        <p className="text-slate-500 text-[10px] mt-0.5">Authority: {pr.source_authority || 'Municipal Tax Department'}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-500 italic p-3 rounded-lg bg-slate-50 dark:bg-slate-800/30 border border-slate-200 dark:border-slate-800">
                    No external municipal property records linked.
                  </p>
                )}
              </div>

              {/* Provenance & Geometry Info */}
              <div>
                <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  Spatial Reference & Geometry
                </h4>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/30 border border-slate-200 dark:border-slate-700/40 text-slate-600 dark:text-slate-400 text-[11px] font-mono leading-relaxed">
                  SRID: EPSG:4326 (WGS 84)<br />
                  Updated at: {new Date(parcel.updated_at).toLocaleString()}<br />
                  System Identifier: {parcel.id}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'edit' && (
            <div className="space-y-4">
              <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 text-blue-800 dark:text-blue-300 text-xs">
                {hasPermission('parcel:edit')
                  ? 'Authorized officers may update attributes directly. A new immutable version snapshot will be saved to the database.'
                  : 'Enter the proposed attributes and a brief rationale. Changes will be placed in the review queue for officer approval.'}
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Display Label</label>
                  <input
                    type="text"
                    value={displayLabel}
                    onChange={(e) => setDisplayLabel(e.target.value)}
                    className="w-full rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Land Use</label>
                    <select
                      value={landUse}
                      onChange={(e) => setLandUse(e.target.value)}
                      className="w-full rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    >
                      <option value="Residential">Residential</option>
                      <option value="Commercial">Commercial</option>
                      <option value="Mixed">Mixed</option>
                      <option value="Civic/Public">Civic/Public</option>
                      <option value="Industrial">Industrial</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Reported Area (m²)</label>
                    <input
                      type="number"
                      value={reportedArea}
                      onChange={(e) => setReportedArea(e.target.value ? Number(e.target.value) : '')}
                      className="w-full rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Reason for Change / Justification</label>
                  <textarea
                    rows={3}
                    value={rationale}
                    onChange={(e) => setRationale(e.target.value)}
                    placeholder="Enter the reason for this modification (e.g. Field inspection confirmed commercial use)..."
                    className="w-full rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={handleProposeChange}
                  disabled={isSubmitting}
                  className="rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition flex items-center gap-1.5"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Submit Proposal</span>
                </button>
                {hasPermission('parcel:edit') && (
                  <button
                    type="button"
                    onClick={handleDirectEdit}
                    disabled={isSubmitting}
                    className="rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-semibold text-white shadow-sm transition flex items-center gap-1.5"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>Save Changes</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {activeTab === 'history' && (
            <div className="space-y-3">
              {loadingHistory ? (
                <p className="text-center py-6 text-slate-500 dark:text-slate-400">Loading version history...</p>
              ) : versions.length === 0 ? (
                <p className="text-center py-6 text-slate-500 dark:text-slate-400">No previous versions recorded.</p>
              ) : (
                versions.map((ver) => (
                  <div key={ver.id} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-800 dark:text-slate-200">Version {ver.version_number}</span>
                        <span className="text-[10px] text-slate-500">{new Date(ver.created_at).toLocaleString()}</span>
                      </div>
                      <p className="text-slate-600 dark:text-slate-400 text-xs mt-1">{ver.change_summary || 'Snapshot update'}</p>
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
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
