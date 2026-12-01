// GeoSync Typed API Client

export interface User {
  id: string;
  email: string;
  display_name: string;
  is_active: boolean;
  last_login_at?: string;
  created_at: string;
  roles: string[];
  permissions: string[];
}

export interface Dataset {
  id: string;
  name: string;
  description?: string;
  source_name: string;
  source_uri?: string;
  licence_note?: string;
  data_type: string;
  source_crs?: string;
  target_crs: string;
  status: string;
  checksum?: string;
  storage_key?: string;
  feature_count: number;
  created_at: string;
  updated_at: string;
}

export interface ProcessingJob {
  id: string;
  dataset_id?: string;
  dataset_version_id?: string;
  job_type: string;
  status: string;
  progress: number;
  started_at?: string;
  completed_at?: string;
  counts_json?: Record<string, any>;
  error_summary?: string;
  created_at: string;
}

export interface Parcel {
  id: string;
  parcel_code?: string;
  administrative_area_id?: string;
  display_label: string;
  land_use?: string;
  reported_area?: number;
  area_unit: string;
  computed_area?: number;
  status: string;
  geometry?: any;
  min_lon?: number;
  min_lat?: number;
  max_lon?: number;
  max_lat?: number;
  current_version_id?: string;
  created_at: string;
  updated_at: string;
  property_records?: any[];
}

export interface QualityIssue {
  id: string;
  dataset_id?: string;
  source_feature_id?: string;
  canonical_type?: string;
  canonical_id?: string;
  issue_type: string;
  severity: 'info' | 'warning' | 'error' | 'critical';
  title: string;
  details?: Record<string, any>;
  status: 'open' | 'assigned' | 'in_review' | 'resolved' | 'dismissed' | 'reopened';
  assigned_to?: string;
  resolution_note?: string;
  created_at: string;
  updated_at: string;
  resolved_at?: string;
}

export interface MatchCandidate {
  id: string;
  left_source_feature_id: string;
  right_source_feature_id: string;
  score: number;
  score_band: 'high' | 'medium' | 'low';
  evidence: {
    identifier?: any;
    address?: any;
    spatial?: any;
    explanation?: string;
  };
  rules_version: string;
  status: 'pending' | 'accepted' | 'rejected' | 'deferred';
  reviewed_by?: string;
  reviewed_at?: string;
  decision_note?: string;
  created_at: string;
  left_feature_summary?: any;
  right_feature_summary?: any;
}

export interface ChangeProposal {
  id: string;
  canonical_type: string;
  canonical_id: string;
  proposed_patch: Record<string, any>;
  status: 'pending' | 'approved' | 'rejected';
  submitted_by?: string;
  reviewer_id?: string;
  rationale: string;
  decision_note?: string;
  submitted_at: string;
  decided_at?: string;
}

export interface Layer {
  id: string;
  name: string;
  description?: string;
  dataset_id?: string;
  layer_type: string;
  style?: Record<string, any>;
  is_enabled: boolean;
  visibility_scope: string;
  created_at: string;
}

export interface DashboardSummary {
  total_parcels: number;
  total_datasets: number;
  open_quality_issues: number;
  pending_match_candidates: number;
  pending_change_proposals: number;
  total_audit_events: number;
  quality_metrics: {
    geometry_validity_percent: number;
    identifier_completeness_percent: number;
    open_issues_count: number;
    pending_matches_count: number;
  };
  recent_jobs: any[];
  recent_issues: any[];
  layers_summary: any[];
}

export interface RtcDocumentData {
  district?: string;
  taluk?: string;
  hobli?: string;
  village?: string;
  survey_number?: string;
  hissa_number?: string;
  extent_acres?: number;
  extent_guntas?: number;
  extent_raw?: string;
  extent_sqm?: number;
  land_classification?: string;
  record_date?: string;
  khata_number?: string;
  overall_confidence?: number;
  fields_confidence?: Record<string, number>;
  fields_status?: Record<string, string>;
  raw_text_excerpt?: string;
  extraction_method?: string;
  warnings?: string[];
}

export interface FieldComparisonResult {
  field: string;
  geosync_value?: any;
  rtc_value?: any;
  status: string; // 'Match' | 'Mismatch' | 'Missing in GeoSync' | 'Missing in RTC' | 'Unable to compare' | 'Needs review'
  rule: string;
  explanation: string;
}

export interface SpatialValidationSummary {
  is_valid_geometry: boolean;
  geometry_type?: string;
  crs: string;
  bbox?: number[];
  computed_area_sqm?: number;
  reported_area_sqm?: number;
  rtc_area_sqm?: number;
  area_discrepancy_percent?: number;
  area_tolerance_percent: number;
  overlaps_detected: number;
  boundary_disclaimer: string;
}

export interface BhoomiValidationRecord {
  id: string;
  parcel_id?: string;
  parcel_code?: string;
  source_type: string;
  source_filename?: string;
  is_official_source: boolean;
  verification_method: string;
  record_date?: string;
  overall_status: string;
  recommended_action: string;
  notes?: string;
  extracted_fields: RtcDocumentData;
  geosync_fields: Record<string, any>;
  field_comparisons: FieldComparisonResult[];
  spatial_validation?: SpatialValidationSummary;
  validated_by?: string;
  created_at: string;
}

export interface BhoomiStatusResponse {
  official_api_available: boolean;
  official_api_message: string;
  ai_provider_configured: boolean;
  ai_provider_name: string;
  pypdf_ocr_available: boolean;
  supported_formats: string[];
  system_notice: string;
}

export interface DemoFixture {
  id: string;
  name: string;
  scenario: string;
  description: string;
  data: RtcDocumentData;
}

const API_BASE = '/api/v1';


async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('geosync_token');
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> || {}),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    if (res.status === 401) {
      localStorage.removeItem('geosync_token');
      localStorage.removeItem('geosync_user');
      if (!window.location.pathname.includes('/login')) {
        window.location.href = '/login';
      }
    }
    const errData = await res.json().catch(() => ({}));
    const message = errData?.error?.message || errData?.detail || `HTTP Error ${res.status}`;
    throw new Error(message);
  }

  return res.json();
}

export const api = {
  // Auth
  login: (data: { email: string; password: string }) =>
    request<{ access_token: string; user_id: string; email: string; display_name: string; roles: string[]; permissions: string[] }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getMe: () => request<User>('/auth/me'),
  logout: () => request('/auth/logout', { method: 'POST' }),

  // Dashboard
  getDashboardSummary: () => request<DashboardSummary>('/dashboard/summary'),

  // Datasets
  getDatasets: (params?: { page?: number; page_size?: number; search?: string; status?: string }) => {
    const q = new URLSearchParams();
    if (params?.page) q.append('page', params.page.toString());
    if (params?.page_size) q.append('page_size', params.page_size.toString());
    if (params?.search) q.append('search', params.search);
    if (params?.status) q.append('status_filter', params.status);
    return request<{ items: Dataset[]; total: number; page: number; page_size: number }>(`/datasets?${q.toString()}`);
  },
  createDataset: (data: any) => request<Dataset>('/datasets', { method: 'POST', body: JSON.stringify(data) }),
  uploadDatasetFile: (id: string, formData: FormData) =>
    request<any>(`/datasets/${id}/uploads`, { method: 'POST', body: formData }),
  saveFieldMapping: (id: string, mapping: Record<string, string>) =>
    request(`/datasets/${id}/field-mapping`, { method: 'POST', body: JSON.stringify({ mapping_json: mapping }) }),
  processDataset: (id: string) => request<any>(`/datasets/${id}/process`, { method: 'POST' }),
  archiveDataset: (id: string) => request(`/datasets/${id}`, { method: 'DELETE' }),

  // Jobs
  getJob: (id: string) => request<ProcessingJob>(`/jobs/${id}`),
  getJobIssues: (id: string) => request<QualityIssue[]>(`/jobs/${id}/issues`),
  cancelJob: (id: string) => request(`/jobs/${id}/cancel`, { method: 'POST' }),

  // Map
  getLayers: () => request<Layer[]>('/map/layers'),
  createLayer: (data: any) => request<Layer>('/map/layers', { method: 'POST', body: JSON.stringify(data) }),
  getMapFeatures: (bounds?: { min_lon: number; min_lat: number; max_lon: number; max_lat: number }, land_use?: string, status?: string) => {
    const q = new URLSearchParams();
    if (bounds) {
      q.append('min_lon', bounds.min_lon.toString());
      q.append('min_lat', bounds.min_lat.toString());
      q.append('max_lon', bounds.max_lon.toString());
      q.append('max_lat', bounds.max_lat.toString());
    }
    if (land_use) q.append('land_use', land_use);
    if (status) q.append('status_filter', status);
    q.append('limit', '500');
    return request<any>(`/map/features?${q.toString()}`);
  },

  // Records
  getParcels: (params?: { page?: number; page_size?: number; search?: string; land_use?: string; status?: string }) => {
    const q = new URLSearchParams();
    if (params?.page) q.append('page', params.page.toString());
    if (params?.page_size) q.append('page_size', params.page_size.toString());
    if (params?.search) q.append('search', params.search);
    if (params?.land_use) q.append('land_use', params.land_use);
    if (params?.status) q.append('status_filter', params.status);
    return request<{ items: Parcel[]; total: number; page: number; page_size: number }>(`/records/parcels?${q.toString()}`);
  },
  getParcel: (id: string) => request<Parcel>(`/records/parcels/${id}`),
  updateParcel: (id: string, data: any) => request<Parcel>(`/records/parcels/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  getParcelVersions: (id: string) => request<any[]>(`/records/parcels/${id}/versions`),

  // Change Proposals
  getChangeProposals: (status?: string) => {
    const q = status ? `?status_filter=${status}` : '';
    return request<ChangeProposal[]>(`/change-proposals${q}`);
  },
  submitChangeProposal: (data: { canonical_type: string; canonical_id: string; proposed_patch: any; rationale: string }) =>
    request<ChangeProposal>('/change-proposals', { method: 'POST', body: JSON.stringify(data) }),
  decideChangeProposal: (id: string, decision: 'approved' | 'rejected', decision_note?: string) =>
    request<ChangeProposal>(`/change-proposals/${id}/decision`, {
      method: 'POST',
      body: JSON.stringify({ decision, decision_note }),
    }),

  // Quality Issues
  getQualityIssues: (params?: { status?: string; severity?: string; issue_type?: string }) => {
    const q = new URLSearchParams();
    if (params?.status) q.append('status_filter', params.status);
    if (params?.severity) q.append('severity_filter', params.severity);
    if (params?.issue_type) q.append('issue_type', params.issue_type);
    return request<QualityIssue[]>(`/quality/issues?${q.toString()}`);
  },
  updateQualityIssue: (id: string, data: { status?: string; assigned_to?: string; resolution_note?: string }) =>
    request<QualityIssue>(`/quality/issues/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),

  // Matching
  runMatchingJob: () => request<any>('/matching/jobs', { method: 'POST' }),
  getMatchCandidates: (params?: { status?: string; score_band?: string }) => {
    const q = new URLSearchParams();
    if (params?.status) q.append('status_filter', params.status);
    if (params?.score_band) q.append('score_band', params.score_band);
    return request<MatchCandidate[]>(`/matching/candidates?${q.toString()}`);
  },
  decideMatchCandidate: (id: string, decision: 'accepted' | 'rejected' | 'deferred', decision_note?: string) =>
    request<MatchCandidate>(`/matching/candidates/${id}/decision`, {
      method: 'POST',
      body: JSON.stringify({ decision, decision_note }),
    }),

  // Reports
  getQualityReport: () => request<any>('/reports/quality'),

  // Exports
  createExport: (format: 'geojson' | 'csv', filters?: any) =>
    request<any>('/exports', { method: 'POST', body: JSON.stringify({ format, filters }) }),
  getExportStatus: (id: string) => request<any>(`/exports/${id}`),
  getExportDownloadUrl: (id: string) => `/api/v1/exports/${id}/download`,

  // Admin
  getUsers: () => request<User[]>('/admin/users'),
  createUser: (data: any) => request<User>('/admin/users', { method: 'POST', body: JSON.stringify(data) }),
  updateUser: (id: string, data: any) => request<User>(`/admin/users/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  getAuditEvents: (limit: number = 100) => request<any[]>(`/admin/audit-events?limit=${limit}`),
  getSettings: () => request<any[]>('/admin/settings'),
  updateSetting: (key: string, value_json: any) =>
    request('/admin/settings', { method: 'POST', body: JSON.stringify({ key, value_json }) }),

  // Notifications
  getNotifications: () => request<any[]>('/notifications'),
  markNotificationRead: (id: string) => request(`/notifications/${id}/read`, { method: 'PATCH' }),

  // Bhoomi Validation
  getBhoomiStatus: () => request<BhoomiStatusResponse>('/bhoomi/status'),
  getBhoomiDemoFixtures: () => request<DemoFixture[]>('/bhoomi/demo-fixtures'),
  uploadRtcDocument: (formData: FormData) =>
    request<{ filename: string; file_size_bytes: number; content_type: string; extraction: RtcDocumentData; message: string }>('/bhoomi/upload-rtc', {
      method: 'POST',
      body: formData,
    }),
  compareBhoomiRecord: (data: { parcel_id: string; rtc_data: RtcDocumentData; source_filename?: string; source_type?: string; notes?: string }) =>
    request<BhoomiValidationRecord>('/bhoomi/compare', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getBhoomiValidations: (params?: { page?: number; page_size?: number; status?: string }) => {
    const q = new URLSearchParams();
    if (params?.page) q.append('page', params.page.toString());
    if (params?.page_size) q.append('page_size', params.page_size.toString());
    if (params?.status) q.append('status_filter', params.status);
    return request<{ items: BhoomiValidationRecord[]; total: number; page: number; page_size: number }>(`/bhoomi/validations?${q.toString()}`);
  },
  getBhoomiValidation: (id: string) => request<BhoomiValidationRecord>(`/bhoomi/validations/${id}`),
  getBhoomiExportUrl: (id: string) => `/api/v1/bhoomi/validations/${id}/export`,
};
