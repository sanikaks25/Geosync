import React, { useState } from 'react';
import {
  X,
  Upload,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  FileText,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import { api } from '../../api/client';

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const UploadModal: React.FC<UploadModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const [step, setStep] = useState<'details' | 'uploading' | 'mapping' | 'complete'>('details');
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState('');
  const [sourceName, setSourceName] = useState('');
  const [dataType, setDataType] = useState('cadastral_parcels');
  const [sourceCrs, setSourceCrs] = useState('EPSG:4326');
  const [targetCrs, setTargetCrs] = useState('EPSG:4326');

  // Inspection results & created dataset state
  const [datasetId, setDatasetId] = useState<string | null>(null);
  const [uploadResult, setUploadResult] = useState<any | null>(null);
  const [fieldMapping, setFieldMapping] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const f = e.target.files[0];
      setFile(f);
      if (!name) {
        setName(f.name.replace(/\.[^/.]+$/, '').replace(/_/g, ' '));
      }
    }
  };

  const handleStartUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('Please select a geospatial file to upload.');
      return;
    }

    setLoading(true);
    setError(null);
    setStep('uploading');

    try {
      // 1. Create Dataset Metadata
      const ds = await api.createDataset({
        name,
        source_name: sourceName || 'Municipal Authority',
        data_type: dataType,
        source_crs: sourceCrs,
        target_crs: targetCrs,
        licence_note: 'Demonstration and integration dataset fixture.',
      });
      setDatasetId(ds.id);

      // 2. Upload file
      const formData = new FormData();
      formData.append('file', file);
      if (sourceCrs) formData.append('source_crs', sourceCrs);
      if (targetCrs) formData.append('target_crs', targetCrs);

      const res = await api.uploadDatasetFile(ds.id, formData);
      setUploadResult(res);

      // Inferred field mapping
      const inferred: Record<string, string> = {};
      (res.inferred_fields || []).forEach((f: string) => {
        const lf = f.toLowerCase();
        if (['parcel_id', 'pin', 'id', 'plot_no', 'khasra'].includes(lf)) inferred[f] = 'parcel_code';
        else if (['label', 'name', 'title'].includes(lf)) inferred[f] = 'display_label';
        else if (['landuse', 'use_type', 'zone'].includes(lf)) inferred[f] = 'land_use';
        else if (['area', 'shape_area', 'sq_m', 'sqm'].includes(lf)) inferred[f] = 'reported_area';
        else if (['address', 'site_address'].includes(lf)) inferred[f] = 'address_text';
      });
      setFieldMapping(inferred);

      setStep('mapping');
    } catch (err: any) {
      setError(err.message || 'Upload failed');
      setStep('details');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveMappingAndProcess = async () => {
    if (!datasetId) return;
    setLoading(true);
    setError(null);

    try {
      // Save mapping
      await api.saveFieldMapping(datasetId, fieldMapping);
      // Process dataset
      await api.processDataset(datasetId);
      setStep('complete');
      onSuccess();
    } catch (err: any) {
      setError(err.message || 'Processing failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-xl rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95">
        {/* Header */}
        <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-850">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-brand-600/20 text-brand-400 border border-brand-500/30">
              <Upload className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Ingest Geospatial Dataset</h3>
              <p className="text-xs text-slate-400">Validate schema, detect CRS, and map fields</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content Steps */}
        <div className="p-6">
          {error && (
            <div className="mb-4 rounded-xl border border-red-800/60 bg-red-950/30 p-3 text-xs text-red-300 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-red-400 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {step === 'details' && (
            <form onSubmit={handleStartUpload} className="space-y-4">
              {/* File Dropzone */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Dataset File (GeoJSON, CSV, Shapefile .zip, GeoPackage)
                </label>
                <div className="border-2 border-dashed border-slate-700 hover:border-brand-500 rounded-xl p-5 text-center cursor-pointer transition bg-slate-800/40 relative">
                  <input
                    type="file"
                    onChange={handleFileChange}
                    accept=".geojson,.json,.csv,.zip,.gpkg"
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                  <FileText className="mx-auto h-8 w-8 text-slate-400 mb-1" />
                  {file ? (
                    <div>
                      <p className="text-xs font-semibold text-brand-300">{file.name}</p>
                      <p className="text-[11px] text-slate-500">{(file.size / (1024 * 1024)).toFixed(2)} MB</p>
                    </div>
                  ) : (
                    <div>
                      <p className="text-xs font-medium text-slate-300">Click to browse or drag and drop</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">Supports GeoJSON, CSV with coords, Shapefile ZIP, GeoPackage</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Dataset Name */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Dataset Title</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Ward 04 Cadastral Survey 2026"
                  className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:ring-1 focus:ring-brand-500"
                />
              </div>

              {/* Source & Data Type */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Source Name</label>
                  <input
                    type="text"
                    required
                    value={sourceName}
                    onChange={(e) => setSourceName(e.target.value)}
                    placeholder="e.g. Municipal Cadastre Department"
                    className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2 text-xs text-slate-100 placeholder-slate-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Dataset Type</label>
                  <select
                    value={dataType}
                    onChange={(e) => setDataType(e.target.value)}
                    className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2 text-xs text-slate-100"
                  >
                    <option value="cadastral_parcels">Cadastral Parcels</option>
                    <option value="property_register">Property Register</option>
                    <option value="survey_observations">Survey Observations</option>
                    <option value="planning_zoning">Planning & Zoning</option>
                  </select>
                </div>
              </div>

              {/* CRS Settings */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Source CRS</label>
                  <select
                    value={sourceCrs}
                    onChange={(e) => setSourceCrs(e.target.value)}
                    className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2 text-xs text-slate-100"
                  >
                    <option value="EPSG:4326">EPSG:4326 (WGS 84 Lat/Lon)</option>
                    <option value="EPSG:3857">EPSG:3857 (Web Mercator Meters)</option>
                    <option value="EPSG:32643">EPSG:32643 (UTM 43N Metric)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Target Storage CRS</label>
                  <input
                    type="text"
                    readOnly
                    value="EPSG:4326 (Canonical)"
                    className="w-full rounded-xl bg-slate-800/60 border border-slate-700 px-3 py-2 text-xs text-slate-400 cursor-not-allowed"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl px-4 py-2 text-xs font-medium text-slate-400 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading || !file}
                  className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white shadow-lg hover:bg-brand-500 disabled:opacity-50"
                >
                  Inspect & Upload <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </form>
          )}

          {step === 'uploading' && (
            <div className="py-12 text-center space-y-3">
              <RefreshCw className="mx-auto h-8 w-8 text-brand-400 animate-spin" />
              <p className="text-sm font-semibold text-slate-200">Inspecting file schema & geometry...</p>
              <p className="text-xs text-slate-500">Checking for ZIP bombs, CRS definitions, and attribute bounds</p>
            </div>
          )}

          {step === 'mapping' && (
            <div className="space-y-4">
              <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700 text-xs flex items-center justify-between">
                <div>
                  <span className="text-slate-400">Detected Features: </span>
                  <span className="font-bold text-white">{uploadResult?.feature_count || 'Parsed'}</span>
                </div>
                <div>
                  <span className="text-slate-400">Detected CRS: </span>
                  <span className="font-bold text-emerald-400">{uploadResult?.source_crs_detected || 'EPSG:4326'}</span>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-300">Map Source Columns to Canonical Schema:</p>
                <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                  {(uploadResult?.inferred_fields || []).map((col: string) => (
                    <div key={col} className="flex items-center justify-between gap-3 p-2 rounded-lg bg-slate-800/40 border border-slate-700/60 text-xs">
                      <span className="font-mono text-slate-300 truncate w-1/2">{col}</span>
                      <select
                        value={fieldMapping[col] || ''}
                        onChange={(e) => setFieldMapping({ ...fieldMapping, [col]: e.target.value })}
                        className="rounded-lg bg-slate-800 border border-slate-700 px-2.5 py-1 text-xs text-slate-200 focus:ring-1 focus:ring-brand-500 w-1/2"
                      >
                        <option value="">(Ignore / Raw Only)</option>
                        <option value="parcel_code">parcel_code (Identifier)</option>
                        <option value="display_label">display_label (Title)</option>
                        <option value="land_use">land_use (Category)</option>
                        <option value="reported_area">reported_area (Area)</option>
                        <option value="address_text">address_text (Address)</option>
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl px-4 py-2 text-xs font-medium text-slate-400 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveMappingAndProcess}
                  disabled={loading}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-lg hover:bg-emerald-500 disabled:opacity-50"
                >
                  {loading ? 'Processing PostGIS...' : 'Validate & Publish to PostGIS'}
                </button>
              </div>
            </div>
          )}

          {step === 'complete' && (
            <div className="py-8 text-center space-y-3">
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
              <h3 className="text-base font-bold text-white">Dataset Successfully Ingested</h3>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                Features have been validated, reprojected, stored in PostGIS, and published to the interactive map.
              </p>
              <button
                onClick={onClose}
                className="mt-4 rounded-xl bg-brand-600 px-5 py-2 text-xs font-semibold text-white shadow hover:bg-brand-500"
              >
                Close & View Dataset
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
