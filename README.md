# GeoSync — Land Record Management Platform

> **Intelligent Integration and Harmonization of Multi-Source Geospatial Data for Urban Land Record Management**

GeoSync brings together multi-source urban spatial and tabular records—such as cadastral parcel boundaries, municipal property tax registers, and field surveys—into a controlled, auditable, and human-in-the-loop GIS workspace.

---

## 1. Technology Architecture

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS (with persistent Light/Dark/System theme), official Google Maps JavaScript API via `@googlemaps/js-api-loader`, Lucide icons.
- **Backend API:** Python 3.13, FastAPI, Pydantic v2, SQLAlchemy 2.0.
- **Spatial Engine:** PostgreSQL 16 with PostGIS 3.4 (with portable local SQLite / Shapely / PyProj spatial query engine).
- **Geospatial Processing:** Shapely 2.2, PyProj 3.8, GeoPandas 1.2, Pyogrio 0.13.
- **Security & RBAC:** Argon2id password hashing, server-enforced role permissions matrix, privacy-hashed audit logging.
- **Deployment:** Docker Compose multi-container setup (PostGIS, FastAPI backend, Nginx frontend).

---

## 2. Quick Start Guide (VS Code / Local Environment)

### Step 1: Environment Setup
Copy the example environment files:
```bash
cp .env.example .env
cp frontend/.env.example frontend/.env
```

### Step 2: Initialize Database and Seed Sample Records
```bash
cd backend
python -m app.db.seed
```

### Step 3: Start the Backend Server
```bash
cd backend
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
- API Base: `http://127.0.0.1:8000`
- Interactive API Docs: `http://127.0.0.1:8000/api/v1/docs`

### Step 4: Start the Frontend Application
In a separate terminal:
```bash
cd frontend
npm install
npm run dev
```
- Web Application: `http://localhost:5173`

---

## 3. Google Maps Integration & Configuration

GeoSync integrates the **official Google Maps JavaScript API** into the map workspace (`InteractiveMapPage.tsx`).

### Environment Variable
Set the browser key in `frontend/.env` (or root `.env`):
```env
VITE_GOOGLE_MAPS_API_KEY=your_google_maps_browser_key_here
```
> **Note:** Whenever you create or modify `.env` files, restart the Vite development server (`npm run dev`) to load the new environment variables.

### Google Cloud Platform Setup:
1. Open the [Google Cloud Console](https://console.cloud.google.com/).
2. Select or create a project with billing enabled.
3. In **APIs & Services > Library**, search for and enable **Maps JavaScript API**.
4. Go to **APIs & Services > Credentials** and click **Create Credentials > API Key**.
5. Recommended Security Restriction:
   - Under **Set application restrictions**, choose **Websites / HTTP referrers**.
   - Add referrers:
     - `http://localhost:5173/*`
     - `http://127.0.0.1:5173/*`
6. Copy the API key and paste it as `VITE_GOOGLE_MAPS_API_KEY` in `frontend/.env`.

### Map Presentation & Data Connection:
- **Real Backend Geometries:** Parcel boundaries are loaded dynamically from `/api/v1/map/features` (GeoJSON FeatureCollection) based on map viewport bounding box and filters.
- **Google Maps Data Layer:** Renders polygons and multipolygons natively with coordinate transformation (`[longitude, latitude]` -> Google Maps `LatLng`).
- **Dynamic Theming:** When switching to Dark Mode, Google Maps applies custom dark styling options (`GOOGLE_MAPS_DARK_STYLE`). In Light Mode, standard crisp roadmap styling is restored.
- **Controls & Features:** Search parcel by code/title, filter by land use and verification status, center study area (Ward 04), fit visible bounds, switch basemap types (Roadmap, Satellite, Terrain), and inspect feature attributes in the side inspector drawer.
- **Graceful Fallback:** If an API key is not configured or is invalid, the workspace displays a professional configuration guide with setup instructions and continues to provide full access to all loaded backend parcel records.

---

## 4. Light / Dark / System Theme System

- **Default Theme:** Light Mode is the default for first-time visitors.
- **Persistent Selection:** User selection (`light`, `dark`, or `system`) is saved in `localStorage` (`geosync_theme_preference`).
- **Instant Updating:** Theme switching updates immediately across all pages, tables, map controls, modals, and drawers without page reload.
- **System Preference Support:** In "System" mode, the application dynamically responds to operating system color-scheme changes (`prefers-color-scheme`).
- **Semantic Tokens:** Managed via CSS variables (`--background`, `--foreground`, `--surface`, `--border`, `--primary`, etc.) in `index.css` alongside Tailwind CSS `dark:` utilities.

---

## 5. Pre-Configured Demonstration Accounts

On the sign-in screen (`/login`), click any of the quick-login role buttons to test different permission levels:

| Role | Email | Password | Allowed Capabilities |
|---|---|---|---|
| **Administrator** | `admin@geosync.local` | `GeoSyncAdmin2026!` | Full access: user management, audit logs, system settings, datasets, matching, and records. |
| **Land-Record Officer** | `officer@geosync.local` | `GeoSyncOfficer2026!` | Review queue, approve change proposals, review candidate matches, resolve quality issues. |
| **GIS Analyst** | `analyst@geosync.local` | `GeoSyncAnalyst2026!` | Upload datasets, schema mapping, CRS reprojection, run candidate matching scans. |
| **Surveyor** | `surveyor@geosync.local` | `GeoSyncSurveyor2026!` | Upload field survey files, submit change proposals for review. |
| **Viewer** | `viewer@geosync.local` | `GeoSyncViewer2026!` | Read-only inspection of published map layers, parcel records, and quality reports. |

---

## 6. Testing & Quality Verification

### Frontend Build & Type Check
```bash
cd frontend
npm run build
```
Compiles TypeScript and bundles production assets with zero errors.

### Backend Automated Test Suite
```bash
cd backend
pytest -v -W ignore
```
All 11 unit and integration tests pass:
- Liveness and readiness health endpoints
- Authentication and token lifecycle
- Granular server-enforced RBAC matrix
- Live database dashboard metrics
- Spatial extent queries
- Parcel records and immutable version history
- Change proposal submission and approval workflow
- Candidate matching and evidence explanations
- Quality issue lifecycle and reports
- GeoJSON and CSV exports
- End-to-end vertical slice

### Live Geospatial Pipeline Audit
With the backend running:
```bash
cd backend
python tests/verify_geospatial_pipeline.py
```
Validates all 12 operational pipeline steps against the live API.

### Security & RBAC Enforcement Audit
```bash
cd backend
python tests/verify_security_audit.py
```
Validates permission checks across all roles with zero unauthorized access vulnerabilities.

---

## 7. Simple, Clear Language Throughout GeoSync

The interface has been redesigned using simple, clear, formal, and municipal English:
- "Land Records" instead of "Geospatial Asset Repository"
- "Upload Dataset" instead of "Initiate Data Ingestion"
- "Find Matching Records" instead of "Execute Matching Algorithm"
- "Review Queue" instead of "Change Proposal Adjudication Pipeline"
- "Data Issues" instead of "Resolve Data Quality Anomalies"
- "View Reports" instead of "Unlock Actionable Insights"

---

## 8. Notice on Cadastral Records
GeoSync provides decision support, spatial harmonization, and change review workflows for municipal administration. Certified legal title requires formal registration according to statutory cadastral jurisdiction.
