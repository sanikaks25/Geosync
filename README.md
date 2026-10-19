# GeoSync — Intelligent Geospatial Data Integration Platform

> **Urban Land & Property Record Management System**  
> Baseline Specification: **GeoSync Master Project Blueprint v1.0**

GeoSync brings together multi-source, heterogeneous urban spatial and tabular records—such as cadastral parcel boundaries, municipal property tax registers, and cadastral field surveys—into a controlled, auditable, and explainable workspace.

---

## 1. Technology Architecture

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Leaflet GIS map engine, Lucide icons.
- **Backend API:** Python 3.13, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic.
- **Spatial Engine:** PostgreSQL 16 with PostGIS 3.4 (with portable local SQLite / Shapely / PyProj spatial query engine).
- **Geospatial Processing:** Shapely 2.2, PyProj 3.8, GeoPandas 1.2, Pyogrio 0.13.
- **Security & RBAC:** Argon2id password hashing, server-enforced role permissions matrix, privacy-hashed audit logging.
- **Deployment:** Docker Compose multi-container setup (PostGIS, FastAPI backend, Nginx frontend).

---

## 2. Quick Start Guide

### Option A: Local Development (Instant Launch)

1. **Clone and Setup Environment:**
   ```bash
   cp .env.example .env
   ```

2. **Initialize Database & Seed Demonstration Fixtures:**
   ```bash
   cd backend
   python -m app.db.seed
   ```

3. **Start the FastAPI Backend:**
   ```bash
   python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
   ```

4. **Start the Frontend Development Server:**
   ```bash
   cd ../frontend
   npm install
   npm run dev
   ```
   Open `http://localhost:5173` in your browser. (The backend also serves the compiled production frontend at `http://127.0.0.1:8000`).

---

### Option B: Docker Compose Deployment

Run the complete containerized stack (PostgreSQL 16 + PostGIS 3.4, FastAPI backend, Nginx reverse proxy):
```bash
docker compose up -d --build
```
- Web Application: `http://localhost`
- API Documentation: `http://localhost:8000/api/v1/docs`

---

## 3. Pre-Configured Demonstration Accounts

GeoSync provides 5 role-based accounts for instant evaluation. On the login screen, click any of the **Quick Switch Demo Account** buttons to log in:

| Role | Email | Password | Allowed Capabilities |
|---|---|---|---|
| **Administrator** | `admin@geosync.local` | `GeoSyncAdmin2026!` | Full access: user management, system audit logs, CRS settings, datasets, matching, and records. |
| **Land-Record Officer** | `officer@geosync.local` | `GeoSyncOfficer2026!` | Review queue, approve change proposals, review candidate matches, resolve quality issues. |
| **GIS Analyst** | `analyst@geosync.local` | `GeoSyncAnalyst2026!` | Ingest datasets, schema mapping, CRS reprojection, run candidate matching scans. |
| **Surveyor** | `surveyor@geosync.local` | `GeoSyncSurveyor2026!` | Upload field survey files, submit change proposals for review. |
| **Read-Only Viewer** | `viewer@geosync.local` | `GeoSyncViewer2026!` | Consult published map layers, parcel records, and quality reports (mutation actions return 403 Forbidden). |

---

## 4. Verified Geospatial Pipeline

The application implements the complete end-to-end data pipeline:
1. **Upload Dataset:** Supports GeoJSON, CSV (with coordinates), Shapefile ZIP, and GeoPackage. Enforces file size limits (50 MB) and zip bomb safeguards.
2. **Schema Inspection & CRS Detection:** Detects bounding coordinates, geometry types, and CRS metadata. Flags ambiguous CRS for explicit confirmation.
3. **Field Mapping:** Inferred canonical field mapping (`parcel_code`, `display_label`, `land_use`, `reported_area`, `address_text`).
4. **Validation Engine:** Validates geometries (`ST_IsValid`), checks area discrepancies (>15% difference between reported and geodesic area), and detects boundary overlaps.
5. **Coordinate Reprojection:** Reprojects spatial features into target project CRS (`EPSG:4326`) using `pyproj.Transformer`.
6. **PostGIS Storage & Staging:** Publishes valid records to `parcels` and retains immutable source feature lineage in `source_features` and `source_record_links`.
7. **Interactive Map:** Leaflet map with viewport extent querying (`/api/v1/map/features?min_lon=...&min_lat=...`), layer toggles, and feature inspection drawer.
8. **Intelligent Matching Engine:** Computes explainable candidate similarity scores using identifier matching, address token similarity, and spatial intersection IoU.
9. **Review & Approval:** Change proposals queue allowing side-by-side comparison, rationale review, and immutable record version snapshot creation.
10. **Data Quality Tracking:** Actionable issue lifecycle (`open`, `assigned`, `in_review`, `resolved`, `dismissed`).
11. **Reports & Exports:** Real computed quality analytics and permission-checked export to GeoJSON and CSV.

---

## 5. Automated Tests

Run the complete backend test suite:
```bash
python -m pytest backend/tests/ -v -W ignore
```
All 11 tests pass:
- `test_health_endpoints` (Liveness & readiness checks)
- `test_auth_login_and_me` (Argon2id hashing, JWT token lifecycle)
- `test_rbac_server_enforcement` (403 forbidden rejection on unauthorized mutations)
- `test_dashboard_summary_computed` (Live computed database metrics)
- `test_map_spatial_extent_query` (Bounding box extent queries)
- `test_record_search_and_version_history` (Search and optimistic concurrency versioning)
- `test_change_proposal_workflow` (Surveyor submission -> Officer approval workflow)
- `test_intelligent_matching_evidence` (Explainable candidate match scores & evidence)
- `test_quality_issues_and_reports` (Quality issue resolution & analytics)
- `test_export_geojson_and_csv` (GeoJSON FeatureCollection & CSV downloads)
- `test_vertical_slice_end_to_end` (Vertical-slice gate passing 100%)

---

## 6. Directory Structure

```
GeoSync_Project/
├── backend/
│   ├── app/
│   │   ├── api/v1/          # FastAPI routers (auth, map, records, datasets, quality, etc.)
│   │   ├── core/            # Config, Argon2id security, RBAC definitions
│   │   ├── db/              # SQLAlchemy session, PostGIS/spatial adapter, seed scripts
│   │   ├── models/          # 24 Database entities (parcels, datasets, matching, audit, etc.)
│   │   ├── schemas/         # Pydantic request & response models
│   │   ├── services/        # Ingestion, CRS reprojection, geometry validation, matching
│   │   └── main.py          # FastAPI application & SPA static server
│   ├── tests/               # Pytest suite & vertical slice tests
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── api/             # Typed API client
│   │   ├── components/      # Reusable UI & AppShell navigation
│   │   ├── context/         # AuthContext with RBAC permission checker
│   │   ├── features/        # Map, Dashboard, Datasets, Records, Matching, Quality, Admin
│   │   └── styles/          # Tailwind CSS styling & custom scrollbars
│   ├── dist/                # Pre-compiled production bundle
│   ├── Dockerfile
│   └── nginx.conf
├── data/
│   └── sample/              # Synthetic cadastral & tax datasets (Ward 04 study area)
├── docs/                    # Architecture, API specification, Data dictionary, Operations runbook
├── docker-compose.yml       # Production container configuration
└── README.md
```

---

## 7. Important Boundary Note
GeoSync supports information management, evidence inspection, and spatial discrepancy review. It does not independently establish legal title or replace official land registration authorities.
