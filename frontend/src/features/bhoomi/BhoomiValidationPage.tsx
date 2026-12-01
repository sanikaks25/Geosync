import React, { useState, useEffect, useRef } from 'react';
import {
  FileCheck,
  UploadCloud,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  HelpCircle,
  RefreshCw,
  Download,
  Database,
  Building,
  MapPin,
  Calendar,
  Layers,
  ArrowRight,
  ShieldAlert,
  FileText,
  Info,
  Edit3,
  Check,
  ChevronDown,
  Sparkles,
  Search,
} from 'lucide-react';
import {
  api,
  Parcel,
  RtcDocumentData,
  BhoomiValidationRecord,
  BhoomiStatusResponse,
  DemoFixture,
  FieldComparisonResult,
} from '../../api/client';
import { useAuth } from '../../context/AuthContext';

export const BhoomiValidationPage: React.FC = () => {
  const { user, hasPermission } = useAuth();
  const canValidate = hasPermission('parcel:edit') || hasPermission('change:submit');

  // Modes: 'real' (genuine document upload) vs 'demo' (preconfigured fixtures)
  const [activeMode, setActiveMode] = useState<'real' | 'demo'>('real');

  // Status & Fixtures
  const [bhoomiStatus, setBhoomiStatus] = useState<BhoomiStatusResponse | null>(null);
  const [demoFixtures, setDemoFixtures] = useState<DemoFixture[]>([]);
  const [selectedFixtureId, setSelectedFixtureId] = useState<string>('');

  // Step 1: GeoSync Parcels
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [selectedParcel, setSelectedParcel] = useState<Parcel | null>(null);
  const [parcelSearch, setParcelSearch] = useState('');
  const [loadingParcels, setLoadingParcels] = useState(false);

  // Step 2: Upload / Extraction
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [sourceFilename, setSourceFilename] = useState<string>('');

  // Step 3: Extracted RTC Fields (Editable Preview)
  const [extractedData, setExtractedData] = useState<RtcDocumentData>({
    district: '',
    taluk: '',
    hobli: '',
    village: '',
    survey_number: '',
    hissa_number: '',
    extent_raw: '',
    extent_acres: undefined,
    extent_guntas: undefined,
    extent_sqm: undefined,
    land_classification: '',
    record_date: '',
    khata_number: '',
    fields_confidence: {},
    fields_status: {},
    extraction_method: 'deterministic_rule_based',
  });
  const [isEditingFields, setIsEditingFields] = useState(false);

  // Step 4: Comparison & Validation Report
  const [comparing, setComparing] = useState(false);
  const [currentReport, setCurrentReport] = useState<BhoomiValidationRecord | null>(null);
  const [comparisonError, setComparisonError] = useState<string | null>(null);

  // Step 5: Validation History
  const [history, setHistory] = useState<BhoomiValidationRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyTotal, setHistoryTotal] = useState(0);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Initial load: Status, Demo Fixtures, Parcels, History
  useEffect(() => {
    api.getBhoomiStatus().then(setBhoomiStatus).catch(console.error);
    api.getBhoomiDemoFixtures().then(setDemoFixtures).catch(console.error);
    fetchParcels();
    fetchHistory();
  }, []);

  const fetchParcels = () => {
    setLoadingParcels(true);
    api.getParcels({ page_size: 50, search: parcelSearch || undefined })
      .then((res) => {
        setParcels(res.items || []);
        if (res.items && res.items.length > 0 && !selectedParcel) {
          setSelectedParcel(res.items[0]);
        }
      })
      .catch(console.error)
      .finally(() => setLoadingParcels(false));
  };

  const fetchHistory = () => {
    setLoadingHistory(true);
    api.getBhoomiValidations({ page_size: 10 })
      .then((res) => {
        setHistory(res.items || []);
        setHistoryTotal(res.total || 0);
      })
      .catch(console.error)
      .finally(() => setLoadingHistory(false));
  };

  // Handle Mode Change
  const handleModeSwitch = (mode: 'real' | 'demo') => {
    setActiveMode(mode);
    setUploadError(null);
    setComparisonError(null);
    if (mode === 'demo' && demoFixtures.length > 0) {
      loadFixture(demoFixtures[0].id);
    } else {
      // Clear or reset fields for real upload
      setUploadedFile(null);
      setSourceFilename('');
      setExtractedData({
        district: '',
        taluk: '',
        hobli: '',
        village: '',
        survey_number: '',
        hissa_number: '',
        extent_raw: '',
        extent_acres: undefined,
        extent_guntas: undefined,
        extent_sqm: undefined,
        land_classification: '',
        record_date: '',
        khata_number: '',
        fields_confidence: {},
        fields_status: {},
        extraction_method: 'deterministic_rule_based',
      });
    }
  };

  // Load a Demo Fixture
  const loadFixture = (fixtureId: string) => {
    setSelectedFixtureId(fixtureId);
    const fix = demoFixtures.find((f) => f.id === fixtureId);
    if (fix) {
      setSourceFilename(`demo_${fix.id}.pdf`);
      setExtractedData({ ...fix.data });
      // If fixture 1 (matching), auto-select corresponding parcel if available
      if (fix.id === 'fixture-match-01' && parcels.length > 0) {
        const matchingP = parcels.find((p) => p.parcel_code === 'W04-P001') || parcels[0];
        setSelectedParcel(matchingP);
      }
    }
  };

  // Handle Real Document File Selection & Upload
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processUploadedFile(e.target.files[0]);
    }
  };

  const processUploadedFile = (file: File) => {
    setUploadError(null);
    setUploadedFile(file);
    setSourceFilename(file.name);

    // Validate size (15MB)
    if (file.size > 15 * 1024 * 1024) {
      setUploadError('File size exceeds the 15 MB limit.');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);

    setUploadProgress(true);
    api.uploadRtcDocument(formData)
      .then((res) => {
        setExtractedData(res.extraction);
      })
      .catch((err) => {
        setUploadError(err.message || 'Failed to upload and parse the RTC document.');
      })
      .finally(() => setUploadProgress(false));
  };

  // Run Bhoomi Comparison
  const handleRunValidation = () => {
    if (!selectedParcel) {
      setComparisonError('Please select a GeoSync parcel to validate.');
      return;
    }

    setComparing(true);
    setComparisonError(null);

    api.compareBhoomiRecord({
      parcel_id: selectedParcel.id,
      rtc_data: extractedData,
      source_filename: sourceFilename || (activeMode === 'demo' ? 'demo_fixture.pdf' : 'uploaded_rtc.pdf'),
      source_type: activeMode === 'demo' ? 'demo_fixture' : 'document_upload',
      notes: `Validation run in ${activeMode === 'demo' ? 'Demo Fixture Mode' : 'Authentic Document Mode'}`,
    })
      .then((report) => {
        setCurrentReport(report);
        fetchHistory(); // Refresh history table
      })
      .catch((err) => {
        setComparisonError(err.message || 'Validation comparison failed.');
      })
      .finally(() => setComparing(false));
  };

  // Overall Status Badge Helper
  const renderOverallStatusBadge = (status: string) => {
    switch (status) {
      case 'MATCHED — DOCUMENT-BASED COMPARISON':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            MATCHED — DOCUMENT-BASED COMPARISON
          </span>
        );
      case 'MISMATCH FOUND':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800">
            <XCircle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
            MISMATCH FOUND
          </span>
        );
      case 'INCOMPLETE — NEEDS REVIEW':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
            <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            INCOMPLETE — NEEDS REVIEW
          </span>
        );
      case 'OFFICIAL SOURCE VERIFIED':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-300 dark:border-blue-800">
            <Check className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            OFFICIAL SOURCE VERIFIED
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
            <Info className="h-4 w-4" />
            {status}
          </span>
        );
    }
  };

  // Field Status Badge Helper
  const renderFieldStatusBadge = (status: string) => {
    switch (status) {
      case 'Match':
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
            Match
          </span>
        );
      case 'Mismatch':
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
            Mismatch
          </span>
        );
      case 'Missing in GeoSync':
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
            Missing in GeoSync
          </span>
        );
      case 'Missing in RTC':
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
            Missing in RTC
          </span>
        );
      case 'Needs review':
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
            Needs review
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Bhoomi Land Record Validation
            </h1>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900/50 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
              Karnataka Revenue
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Compare canonical GeoSync land parcels against Karnataka Bhoomi RTC (Record of Rights, Tenancy & Crops) records via authentic document extraction or structured demonstration fixtures.
          </p>
        </div>

        {/* Live Government Status Pill */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
            <div className="h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
            <span className="text-[11px] font-medium">
              Source Mode: <strong>Document-Based</strong>
            </span>
          </div>
        </div>
      </div>

      {/* 2. Official Government & Provenance Transparency Notice */}
      <div className="p-3.5 rounded-xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200/80 dark:border-blue-900/50 text-xs text-blue-900 dark:text-blue-200 space-y-1.5">
        <div className="flex items-start gap-2.5">
          <Info className="h-4 w-4 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold text-blue-950 dark:text-blue-100">
              Provenance Notice & Authorized Integration Standard
            </p>
            <p className="text-[11px] text-blue-800 dark:text-blue-300 leading-relaxed">
              Official live Karnataka Bhoomi API verification requires an authorized Department of Revenue enterprise agreement (KSWAN token & digital certificate). In accordance with data integrity guidelines, user-uploaded RTC documents are processed using deterministic text parsing and clearly labeled as <strong>User-Supplied Document Comparisons</strong> without fabricating official government server connections.
            </p>
          </div>
        </div>
      </div>

      {/* 3. Workflow Mode Switcher (Real Document Mode vs Demo Fixtures Mode) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Validation Mode:</span>
          <div className="inline-flex rounded-lg p-0.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <button
              onClick={() => handleModeSwitch('real')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition ${
                activeMode === 'real'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Real RTC Document Mode
            </button>
            <button
              onClick={() => handleModeSwitch('demo')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition ${
                activeMode === 'demo'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Demo Fixtures Mode
            </button>
          </div>
        </div>

        {activeMode === 'demo' ? (
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500 dark:text-slate-400">Select Test Fixture:</span>
            <select
              value={selectedFixtureId}
              onChange={(e) => loadFixture(e.target.value)}
              className="rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-1 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              {demoFixtures.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.scenario})
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Upload any digital RTC PDF or scanned image in English / Kannada.
          </div>
        )}
      </div>

      {/* 4. Two-Column Workspace: GeoSync Parcel Selection + RTC Document Input */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Column Left: GeoSync Parcel Selection */}
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Step 1: Select GeoSync Parcel
              </h2>
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {parcels.length} parcels loaded
            </span>
          </div>

          {/* Search Parcel */}
          <div className="flex items-center gap-2 relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5" />
            <input
              type="text"
              value={parcelSearch}
              onChange={(e) => setParcelSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && fetchParcels()}
              placeholder="Search by code (e.g., W04-P001) or label..."
              className="w-full rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <button
              onClick={fetchParcels}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs text-slate-600 dark:text-slate-300"
            >
              Filter
            </button>
          </div>

          {/* Parcel Dropdown */}
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
              Target Land Parcel:
            </label>
            <select
              value={selectedParcel?.id || ''}
              onChange={(e) => {
                const found = parcels.find((p) => p.id === e.target.value);
                if (found) setSelectedParcel(found);
              }}
              className="w-full rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              {parcels.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.parcel_code || 'No Code'} — {p.display_label} ({p.administrative_area_id || 'Ward-04'})
                </option>
              ))}
            </select>
          </div>

          {/* Selected Parcel Field Attributes Card */}
          {selectedParcel ? (
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {selectedParcel.display_label}
                </span>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                  {selectedParcel.status}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 dark:text-slate-400">
                <div>
                  <span className="text-slate-400 dark:text-slate-500">Parcel Code / Survey:</span>
                  <p className="font-mono font-medium text-slate-800 dark:text-slate-200">
                    {selectedParcel.parcel_code || 'N/A'}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400 dark:text-slate-500">Admin Area / Village:</span>
                  <p className="font-medium text-slate-800 dark:text-slate-200">
                    {selectedParcel.administrative_area_id || 'Ward-04'}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400 dark:text-slate-500">Land Use Category:</span>
                  <p className="font-medium text-slate-800 dark:text-slate-200">
                    {selectedParcel.land_use || 'Not Specified'}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400 dark:text-slate-500">Recorded Area:</span>
                  <p className="font-medium text-slate-800 dark:text-slate-200">
                    {selectedParcel.reported_area ? `${selectedParcel.reported_area.toLocaleString()} sq.m` : 'N/A'}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400 dark:text-slate-500">Computed Geodesic Area:</span>
                  <p className="font-medium text-slate-800 dark:text-slate-200">
                    {selectedParcel.computed_area ? `${selectedParcel.computed_area.toLocaleString()} sq.m` : 'N/A'}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400 dark:text-slate-500">Linked Records:</span>
                  <p className="font-medium text-slate-800 dark:text-slate-200">
                    {selectedParcel.property_records?.length || 0} tax / registry records
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-4 text-center text-xs text-slate-400">
              No parcel selected. Please select a parcel above.
            </div>
          )}
        </div>

        {/* Column Right: RTC Document Upload or Demo Fixture */}
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <UploadCloud className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Step 2: RTC Document Source
              </h2>
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              PDF, PNG, JPG (Max 15MB)
            </span>
          </div>

          {activeMode === 'real' ? (
            <div className="space-y-3">
              {/* Drag & Drop Upload Zone */}
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-blue-500 dark:hover:border-blue-400 rounded-xl p-6 text-center cursor-pointer transition bg-slate-50/50 dark:bg-slate-800/30 hover:bg-slate-50 dark:hover:bg-slate-800/60"
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept=".pdf,.png,.jpg,.jpeg,.webp"
                  className="hidden"
                />
                <div className="flex flex-col items-center gap-2">
                  <div className="p-2.5 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400">
                    <UploadCloud className="h-5 w-5" />
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Click to upload RTC document
                    </span>{' '}
                    <span className="text-xs text-slate-500 dark:text-slate-400">or drag and drop</span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Karnataka Revenue Form 16 (Bhoomi Pahani) PDF or scanned image
                  </p>
                </div>
              </div>

              {/* Upload Status / Errors */}
              {uploadProgress && (
                <div className="flex items-center gap-2 p-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300 text-xs">
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  <span>Processing document and extracting RTC attributes...</span>
                </div>
              )}

              {uploadError && (
                <div className="flex items-center gap-2 p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 text-xs">
                  <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0" />
                  <span>{uploadError}</span>
                </div>
              )}

              {uploadedFile && !uploadProgress && (
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs">
                  <div className="flex items-center gap-2 truncate">
                    <FileText className="h-4 w-4 text-slate-500 flex-shrink-0" />
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                      {uploadedFile.name}
                    </span>
                    <span className="text-slate-400">
                      ({Math.round(uploadedFile.size / 1024)} KB)
                    </span>
                  </div>
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40">
                    Parsed
                  </span>
                </div>
              )}

              {/* Security & Privacy Safeguard Note */}
              <div className="flex items-start gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40 text-[11px] text-slate-500 dark:text-slate-400">
                <ShieldAlert className="h-3.5 w-3.5 text-slate-400 flex-shrink-0 mt-0.5" />
                <span>
                  Privacy Protection: Personal owner names, Aadhaar numbers, and phone records are automatically redacted during extraction. Documents are stored in isolated server directories.
                </span>
              </div>
            </div>
          ) : (
            /* Demo Fixtures View */
            <div className="space-y-3">
              <div className="p-3 rounded-lg bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs text-amber-900 dark:text-amber-200 space-y-1">
                <span className="font-bold flex items-center gap-1.5 text-amber-950 dark:text-amber-100">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  Demonstration Test Mode Active
                </span>
                <p className="text-[11px] text-amber-800 dark:text-amber-300">
                  Using synthetic Karnataka RTC fixtures for system validation. This clearly separates test simulation from authentic government document uploads.
                </p>
              </div>

              {demoFixtures.map((f) => (
                <div
                  key={f.id}
                  onClick={() => loadFixture(f.id)}
                  className={`p-3 rounded-lg border text-xs cursor-pointer transition ${
                    selectedFixtureId === f.id
                      ? 'border-blue-500 bg-blue-50/40 dark:bg-blue-950/30 dark:border-blue-700'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {f.name}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {f.scenario}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    {f.description}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 5. Step 3: Extracted RTC Fields (Interactive & Editable Preview) */}
      <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <FileCheck className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Step 3: Extracted Record Attributes (Preview & Correction)
              </h2>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Review and adjust extracted values before comparing. AI assists in interpretation, but human review ensures certainty.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Method: <strong>{extractedData.extraction_method === 'gemini_ai_assisted' ? 'Gemini AI-Assisted' : 'Deterministic Regex & Rules'}</strong>
            </span>
            <button
              onClick={() => setIsEditingFields(!isEditingFields)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 transition"
            >
              <Edit3 className="h-3 w-3" />
              {isEditingFields ? 'Done Editing' : 'Edit Fields'}
            </button>
          </div>
        </div>

        {/* Field Editor Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 text-xs">
          {/* District */}
          <div className="space-y-1">
            <label className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
              <span>District (ಜಿಲ್ಲೆ):</span>
              <span className="text-[10px] text-slate-400">
                {extractedData.fields_confidence?.district ? `${Math.round(extractedData.fields_confidence.district * 100)}%` : ''}
              </span>
            </label>
            {isEditingFields ? (
              <input
                type="text"
                value={extractedData.district || ''}
                onChange={(e) => setExtractedData({ ...extractedData, district: e.target.value })}
                className="w-full rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 p-1.5 text-xs text-slate-900 dark:text-white"
              />
            ) : (
              <p className="p-1.5 rounded bg-slate-50 dark:bg-slate-800 font-medium text-slate-800 dark:text-slate-200 truncate">
                {extractedData.district || <span className="text-slate-400 italic">Unknown</span>}
              </p>
            )}
          </div>

          {/* Taluk */}
          <div className="space-y-1">
            <label className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
              <span>Taluk (ತಾಲೂಕು):</span>
              <span className="text-[10px] text-slate-400">
                {extractedData.fields_confidence?.taluk ? `${Math.round(extractedData.fields_confidence.taluk * 100)}%` : ''}
              </span>
            </label>
            {isEditingFields ? (
              <input
                type="text"
                value={extractedData.taluk || ''}
                onChange={(e) => setExtractedData({ ...extractedData, taluk: e.target.value })}
                className="w-full rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 p-1.5 text-xs text-slate-900 dark:text-white"
              />
            ) : (
              <p className="p-1.5 rounded bg-slate-50 dark:bg-slate-800 font-medium text-slate-800 dark:text-slate-200 truncate">
                {extractedData.taluk || <span className="text-slate-400 italic">Unknown</span>}
              </p>
            )}
          </div>

          {/* Hobli */}
          <div className="space-y-1">
            <label className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
              <span>Hobli (ಹೋಬಳಿ):</span>
              <span className="text-[10px] text-slate-400">
                {extractedData.fields_confidence?.hobli ? `${Math.round(extractedData.fields_confidence.hobli * 100)}%` : ''}
              </span>
            </label>
            {isEditingFields ? (
              <input
                type="text"
                value={extractedData.hobli || ''}
                onChange={(e) => setExtractedData({ ...extractedData, hobli: e.target.value })}
                className="w-full rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 p-1.5 text-xs text-slate-900 dark:text-white"
              />
            ) : (
              <p className="p-1.5 rounded bg-slate-50 dark:bg-slate-800 font-medium text-slate-800 dark:text-slate-200 truncate">
                {extractedData.hobli || <span className="text-slate-400 italic">Unknown</span>}
              </p>
            )}
          </div>

          {/* Village */}
          <div className="space-y-1">
            <label className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
              <span>Village (ಗ್ರಾಮ):</span>
              <span className="text-[10px] text-slate-400">
                {extractedData.fields_confidence?.village ? `${Math.round(extractedData.fields_confidence.village * 100)}%` : ''}
              </span>
            </label>
            {isEditingFields ? (
              <input
                type="text"
                value={extractedData.village || ''}
                onChange={(e) => setExtractedData({ ...extractedData, village: e.target.value })}
                className="w-full rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 p-1.5 text-xs text-slate-900 dark:text-white"
              />
            ) : (
              <p className="p-1.5 rounded bg-slate-50 dark:bg-slate-800 font-medium text-slate-800 dark:text-slate-200 truncate">
                {extractedData.village || <span className="text-slate-400 italic">Unknown</span>}
              </p>
            )}
          </div>

          {/* Survey Number */}
          <div className="space-y-1">
            <label className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
              <span>Survey Number (ಸರ್ವೆ ನಂ):</span>
              <span className="text-[10px] text-slate-400">
                {extractedData.fields_confidence?.survey_number ? `${Math.round(extractedData.fields_confidence.survey_number * 100)}%` : ''}
              </span>
            </label>
            {isEditingFields ? (
              <input
                type="text"
                value={extractedData.survey_number || ''}
                onChange={(e) => setExtractedData({ ...extractedData, survey_number: e.target.value })}
                className="w-full rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 p-1.5 text-xs text-slate-900 dark:text-white font-mono"
              />
            ) : (
              <p className="p-1.5 rounded bg-slate-50 dark:bg-slate-800 font-mono font-medium text-slate-800 dark:text-slate-200 truncate">
                {extractedData.survey_number || <span className="text-slate-400 italic">Unknown</span>}
              </p>
            )}
          </div>

          {/* Hissa Number */}
          <div className="space-y-1">
            <label className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
              <span>Hissa (ಹಿಸ್ಸಾ ನಂ):</span>
              <span className="text-[10px] text-slate-400">
                {extractedData.fields_confidence?.hissa_number ? `${Math.round(extractedData.fields_confidence.hissa_number * 100)}%` : ''}
              </span>
            </label>
            {isEditingFields ? (
              <input
                type="text"
                value={extractedData.hissa_number || ''}
                onChange={(e) => setExtractedData({ ...extractedData, hissa_number: e.target.value })}
                className="w-full rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 p-1.5 text-xs text-slate-900 dark:text-white font-mono"
              />
            ) : (
              <p className="p-1.5 rounded bg-slate-50 dark:bg-slate-800 font-mono font-medium text-slate-800 dark:text-slate-200 truncate">
                {extractedData.hissa_number || <span className="text-slate-400 italic">Unknown</span>}
              </p>
            )}
          </div>

          {/* Recorded Extent (Acres-Guntas or Raw) */}
          <div className="space-y-1">
            <label className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
              <span>Land Extent (ವಿಸ್ತೀರ್ಣ):</span>
              <span className="text-[10px] text-slate-400">
                {extractedData.extent_sqm ? `${extractedData.extent_sqm.toLocaleString()} sq.m` : ''}
              </span>
            </label>
            {isEditingFields ? (
              <input
                type="text"
                value={extractedData.extent_raw || ''}
                placeholder="e.g. 2-10-0 or 2 Acres 10 Guntas"
                onChange={(e) => {
                  const raw = e.target.value;
                  // Simple auto sqm update if 2-10 format
                  setExtractedData({ ...extractedData, extent_raw: raw });
                }}
                className="w-full rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 p-1.5 text-xs text-slate-900 dark:text-white"
              />
            ) : (
              <p className="p-1.5 rounded bg-slate-50 dark:bg-slate-800 font-medium text-slate-800 dark:text-slate-200 truncate">
                {extractedData.extent_raw ? `${extractedData.extent_raw} (${extractedData.extent_sqm?.toLocaleString() || 0} sq.m)` : <span className="text-slate-400 italic">Unknown</span>}
              </p>
            )}
          </div>

          {/* Land Classification */}
          <div className="space-y-1">
            <label className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
              <span>Classification (ಜಮೀನಿನ ವಿವರ):</span>
              <span className="text-[10px] text-slate-400">
                {extractedData.fields_confidence?.land_classification ? `${Math.round(extractedData.fields_confidence.land_classification * 100)}%` : ''}
              </span>
            </label>
            {isEditingFields ? (
              <input
                type="text"
                value={extractedData.land_classification || ''}
                onChange={(e) => setExtractedData({ ...extractedData, land_classification: e.target.value })}
                className="w-full rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 p-1.5 text-xs text-slate-900 dark:text-white"
              />
            ) : (
              <p className="p-1.5 rounded bg-slate-50 dark:bg-slate-800 font-medium text-slate-800 dark:text-slate-200 truncate">
                {extractedData.land_classification || <span className="text-slate-400 italic">Unknown</span>}
              </p>
            )}
          </div>
        </div>

        {/* Action Button: Run Bhoomi Validation */}
        <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Selected Parcel: <strong>{selectedParcel?.parcel_code || 'None'}</strong> | Source File: <strong>{sourceFilename || 'None'}</strong>
          </div>

          <button
            onClick={handleRunValidation}
            disabled={comparing || !selectedParcel || !canValidate}
            className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2 rounded-lg text-xs font-semibold text-white shadow-sm transition ${
              comparing || !selectedParcel || !canValidate
                ? 'bg-slate-400 dark:bg-slate-700 cursor-not-allowed'
                : 'bg-blue-600 hover:bg-blue-700 active:bg-blue-800'
            }`}
          >
            {comparing ? (
              <>
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                <span>Running Deterministic Validation...</span>
              </>
            ) : (
              <>
                <FileCheck className="h-4 w-4" />
                <span>Compare & Validate Record</span>
              </>
            )}
          </button>
        </div>

        {comparisonError && (
          <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 text-xs flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 flex-shrink-0" />
            <span>{comparisonError}</span>
          </div>
        )}
      </div>

      {/* 6. Step 4: Comprehensive Validation Report */}
      {currentReport && (
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
          {/* Header & Status Banner */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <div className="flex items-center gap-2">
                <FileCheck className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Bhoomi Validation Report
                </h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Report ID: <span className="font-mono">{currentReport.id}</span> | Generated:{' '}
                {new Date(currentReport.created_at).toLocaleString()}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <a
                href={api.getBhoomiExportUrl(currentReport.id)}
                download
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 shadow-sm transition"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export CSV</span>
              </a>
              {renderOverallStatusBadge(currentReport.overall_status)}
            </div>
          </div>

          {/* Section A: Record Source Provenance */}
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 text-xs space-y-2">
            <h3 className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
              <Layers className="h-4 w-4 text-blue-500" />
              A. Record Source & Provenance
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2 text-[11px] text-slate-600 dark:text-slate-400">
              <div>
                <span className="text-slate-400 dark:text-slate-500">Source Type:</span>
                <p className="font-medium text-slate-800 dark:text-slate-200">
                  {currentReport.source_type === 'demo_fixture' ? 'Demonstration Test Fixture' : 'Uploaded RTC Document'}
                </p>
              </div>
              <div>
                <span className="text-slate-400 dark:text-slate-500">Document Filename:</span>
                <p className="font-medium text-slate-800 dark:text-slate-200 truncate">
                  {currentReport.source_filename || 'uploaded_document.pdf'}
                </p>
              </div>
              <div>
                <span className="text-slate-400 dark:text-slate-500">Server Authentication:</span>
                <p className="font-medium text-slate-800 dark:text-slate-200">
                  {currentReport.is_official_source ? 'Official Bhoomi Gateway' : 'User-Supplied (Document-Based)'}
                </p>
              </div>
              <div>
                <span className="text-slate-400 dark:text-slate-500">Verification Method:</span>
                <p className="font-medium text-slate-800 dark:text-slate-200">
                  {currentReport.verification_method}
                </p>
              </div>
            </div>
          </div>

          {/* Section B: Field Comparison Table */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
              <Database className="h-4 w-4 text-blue-500" />
              B. Field-by-Field Comparison Table
            </h3>

            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-3 py-2.5">Field</th>
                    <th className="px-3 py-2.5">GeoSync Value</th>
                    <th className="px-3 py-2.5">RTC Extracted Value</th>
                    <th className="px-3 py-2.5">Result</th>
                    <th className="px-3 py-2.5">Rule & Explanation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[11px]">
                  {currentReport.field_comparisons?.map((fc, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                      <td className="px-3 py-2.5 font-medium text-slate-800 dark:text-slate-200">
                        {fc.field}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300">
                        {fc.geosync_value ? String(fc.geosync_value) : <span className="text-slate-400 italic">None</span>}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300 font-mono">
                        {fc.rtc_value ? String(fc.rtc_value) : <span className="text-slate-400 italic">None</span>}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        {renderFieldStatusBadge(fc.status)}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600 dark:text-slate-400 max-w-xs">
                        <span className="font-medium text-slate-700 dark:text-slate-300 block mb-0.5">
                          {fc.rule}
                        </span>
                        <span>{fc.explanation}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section C: Spatial Validation Summary */}
          {currentReport.spatial_validation && (
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 text-xs space-y-2.5">
              <h3 className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                <MapPin className="h-4 w-4 text-emerald-500" />
                C. Geospatial Validation Summary
              </h3>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-slate-600 dark:text-slate-400">
                <div>
                  <span className="text-slate-400 dark:text-slate-500">Geometry Validity:</span>
                  <p className="font-medium text-slate-800 dark:text-slate-200 flex items-center gap-1">
                    {currentReport.spatial_validation.is_valid_geometry ? (
                      <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                    ) : (
                      <XCircle className="h-3 w-3 text-rose-500" />
                    )}
                    {currentReport.spatial_validation.is_valid_geometry ? 'Valid Polygon' : 'Invalid Geometry'}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400 dark:text-slate-500">CRS Coordinate System:</span>
                  <p className="font-mono font-medium text-slate-800 dark:text-slate-200">
                    {currentReport.spatial_validation.crs} (WGS 84)
                  </p>
                </div>
                <div>
                  <span className="text-slate-400 dark:text-slate-500">Computed Geodesic Area:</span>
                  <p className="font-medium text-slate-800 dark:text-slate-200">
                    {currentReport.spatial_validation.computed_area_sqm ? `${currentReport.spatial_validation.computed_area_sqm.toLocaleString()} sq.m` : 'N/A'}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400 dark:text-slate-500">Area Discrepancy:</span>
                  <p className="font-medium text-slate-800 dark:text-slate-200">
                    {currentReport.spatial_validation.area_discrepancy_percent !== null && currentReport.spatial_validation.area_discrepancy_percent !== undefined
                      ? `${currentReport.spatial_validation.area_discrepancy_percent}%`
                      : 'N/A'}
                  </p>
                </div>
              </div>

              {/* Boundary Legal Disclaimer */}
              <div className="p-2.5 rounded bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-2">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                <span>{currentReport.spatial_validation.boundary_disclaimer}</span>
              </div>
            </div>
          )}

          {/* Section D: Recommended Action */}
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 text-xs space-y-1">
            <h3 className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
              <ArrowRight className="h-4 w-4 text-blue-500" />
              D. Recommended Review Action
            </h3>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
              {currentReport.recommended_action}
            </p>
          </div>
        </div>
      )}

      {/* 7. Step 5: Validation History Table */}
      <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Validation History & Audit Trail
            </h2>
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Total records: <strong>{historyTotal}</strong>
          </span>
        </div>

        {history.length > 0 ? (
          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-3 py-2">Timestamp</th>
                  <th className="px-3 py-2">Parcel Code</th>
                  <th className="px-3 py-2">Source Type</th>
                  <th className="px-3 py-2">Filename</th>
                  <th className="px-3 py-2">Overall Result</th>
                  <th className="px-3 py-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[11px]">
                {history.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                    <td className="px-3 py-2 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {new Date(item.created_at).toLocaleString()}
                    </td>
                    <td className="px-3 py-2 font-mono font-medium text-slate-800 dark:text-slate-200">
                      {item.parcel_code || 'N/A'}
                    </td>
                    <td className="px-3 py-2 text-slate-600 dark:text-slate-400">
                      {item.source_type === 'demo_fixture' ? 'Demo Fixture' : 'RTC Upload'}
                    </td>
                    <td className="px-3 py-2 text-slate-600 dark:text-slate-400 truncate max-w-xs">
                      {item.source_filename || 'uploaded_rtc.pdf'}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      {renderOverallStatusBadge(item.overall_status)}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <button
                        onClick={() => setCurrentReport(item)}
                        className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        View Report
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-6 text-center text-xs text-slate-400">
            No validation attempts recorded yet. Run a validation above to record audit history.
          </div>
        )}
      </div>
    </div>
  );
};
