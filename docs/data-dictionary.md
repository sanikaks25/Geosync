# GeoSync Data Dictionary & Spatial Schema

## 1. Core Principles
- **UUID Primary Keys:** All mutable business entities use stable UUID primary keys.
- **Explicit Spatial Reference System:** Vector geometries enforce explicit SRID definitions (`EPSG:4326` for canonical storage; local metric projections e.g. `EPSG:3857` or UTM for area and distance measurements).
- **Provenance Retention:** Canonical records retain explicit foreign-key and linkage references back to the original `SourceFeature` and `DatasetVersion`.
- **Immutable Versioning:** Updates to approved records create immutable `RecordVersion` snapshots rather than overwriting prior states.

---

## 2. Table Specifications

### `parcels`
Canonical curated parcel records.
| Field | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID (String 36) | Primary Key | Stable internal identifier. |
| `parcel_code` | VARCHAR(100) | Indexed | Cadastral parcel identifier (e.g. `W04-P001`). |
| `administrative_area_id`| VARCHAR(100) | Indexed | Administrative ward/sector identifier. |
| `display_label` | VARCHAR(255) | Non-null | Human-readable title or plot descriptor. |
| `land_use` | VARCHAR(100) | Indexed | Classification: Residential, Commercial, Industrial, Mixed, Civic. |
| `reported_area` | FLOAT | Nullable | Area declared in original source document (m²). |
| `area_unit` | VARCHAR(50) | Default `sq_meters` | Measurement unit. |
| `computed_area` | FLOAT | Derived | True geodesic area calculated from geometry (m²). |
| `status` | VARCHAR(50) | Indexed | Workflow state: `approved`, `pending_review`, `draft`, `archived`. |
| `geom` | Geometry | PostGIS/Shapely | Polygon or MultiPolygon boundary in `EPSG:4326`. |
| `min_lon, min_lat, max_lon, max_lat` | FLOAT | Indexed | Bounding box coordinates for rapid spatial extent queries. |
| `current_version_id` | UUID | Foreign Key | Active snapshot version identifier. |
| `created_at, updated_at` | TIMESTAMP | UTC | System modification timestamps. |

### `source_features`
Raw imported representations from external files.
| Field | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | Primary Key | Feature identifier. |
| `dataset_version_id` | UUID | Foreign Key | Parent dataset version. |
| `source_feature_key` | VARCHAR(255) | Indexed | Identifier from source file. |
| `attributes` | JSONB / JSON | Nullable | Raw attribute payload from input file. |
| `geom` | Geometry | Nullable | Raw geometry before or after reprojection. |
| `validation_status` | VARCHAR(50) | Non-null | Status: `valid`, `invalid_geom`, `missing_fields`, `warning`. |

### `match_candidates`
Explainable candidate pairs identified by matching engine.
| Field | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | Primary Key | Candidate pair identifier. |
| `left_source_feature_id` | UUID | Foreign Key | Primary feature. |
| `right_source_feature_id`| UUID | Foreign Key | Candidate matching feature. |
| `score` | FLOAT | 0.00 – 1.00 | Algorithmic weighted similarity score. |
| `score_band` | VARCHAR(50) | Indexed | Categorization: `high`, `medium`, `low`. |
| `evidence` | JSON | Non-null | Breakdown of identifier match, address similarity, and spatial IoU. |
| `status` | VARCHAR(50) | Default `pending`| Decision state: `pending`, `accepted`, `rejected`, `deferred`. |

### `change_proposals`
Reviewable change requests.
| Field | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | Primary Key | Proposal identifier. |
| `canonical_type` | VARCHAR(50) | Default `parcel` | Entity type. |
| `canonical_id` | UUID | Indexed | Target record identifier. |
| `proposed_patch` | JSON | Non-null | Key-value dictionary of proposed attribute/geometry changes. |
| `status` | VARCHAR(50) | Indexed | State: `pending`, `approved`, `rejected`. |
| `rationale` | TEXT | Non-null | Submitter's justification. |
| `decision_note` | TEXT | Nullable | Reviewer's adjudication reason. |

### `audit_events`
Append-only log of security and data-changing operations.
| Field | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | Primary Key | Audit entry identifier. |
| `actor_user_id` | UUID | Foreign Key | User who performed the action. |
| `action` | VARCHAR(100) | Indexed | Event name (e.g. `auth:login`, `parcel:edit`, `change:approve`). |
| `resource_type` | VARCHAR(50) | Non-null | Target resource category. |
| `resource_id` | VARCHAR(36) | Nullable | Target resource ID. |
| `outcome` | VARCHAR(50) | Non-null | `success`, `failure`, `denied`. |
| `ip_hash_or_redacted`| VARCHAR(100) | Privacy hashed | SHA-256 hashed IP for audit integrity without PII exposure. |
| `metadata_json` | JSON | Sanitized | Redacted operation metadata. |
