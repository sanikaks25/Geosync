# GeoSync Operations & Deployment Runbook

## 1. Quick Start Commands

### Local Development Setup (Windows / Linux / macOS)
1. **Configure Environment:**
   ```bash
   cp .env.example .env
   ```
2. **Initialize Database & Seed Demonstration Data:**
   ```bash
   cd backend
   python -m app.db.seed
   ```
3. **Launch Backend Server:**
   ```bash
   uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
   ```
4. **Launch Frontend Development Server:**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Access web interface at `http://localhost:5173`.

---

## 2. Docker Deployment

Launch full multi-container stack including PostgreSQL 16 with PostGIS 3.4, FastAPI backend, and Nginx frontend:
```bash
docker compose up -d --build
```
- Web Application: `http://localhost`
- API Documentation: `http://localhost:8000/api/v1/docs`
- PostGIS Database: `localhost:5432`

---

## 3. Pre-Configured Demonstration Accounts

| Role | Email | Password | Capabilities |
|---|---|---|---|
| **Administrator** | `admin@geosync.local` | `GeoSyncAdmin2026!` | Full administrative, user management, audit & setting controls. |
| **Land-Record Officer** | `officer@geosync.local` | `GeoSyncOfficer2026!` | Approve proposals, review candidates, resolve discrepancies. |
| **GIS Analyst** | `analyst@geosync.local` | `GeoSyncAnalyst2026!` | Ingest datasets, map schemas, execute matching scans. |
| **Surveyor** | `surveyor@geosync.local` | `GeoSyncSurveyor2026!` | Submit field survey observations and change proposals. |
| **Read-Only Viewer** | `viewer@geosync.local` | `GeoSyncViewer2026!` | Consult map layers, parcels, and quality reports. |

---

## 4. Backup & Restore Drill (Blueprint Sec 13.3)

### Backup Database
```bash
# For PostgreSQL / PostGIS container:
docker exec -t geosync-db pg_dump -U geosync -F c -b -v -f /var/lib/postgresql/data/backup_$(date +%Y%m%d).dump geosync

# For Local SQLite:
cp backend/geosync.db backend/geosync_backup_$(date +%Y%m%d).db
```

### Restore Database
```bash
# For PostgreSQL / PostGIS container:
docker exec -i geosync-db pg_restore -U geosync -d geosync -v /var/lib/postgresql/data/backup_target.dump

# For Local SQLite:
cp backend/geosync_backup_target.db backend/geosync.db
```

---

## 5. Security & Verification Checks

Run the automated test suite before any release:
```bash
# Run all backend & geospatial tests:
python -m pytest backend/tests/ -v -W ignore

# Run vertical-slice gate test:
python -m pytest backend/tests/test_vertical_slice.py -v -W ignore
```
