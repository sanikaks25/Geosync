# GeoSync REST API Specification

Base Path: `/api/v1`  
Interactive OpenAPI Swagger Docs: `http://localhost:8000/api/v1/docs`  
ReDoc Documentation: `http://localhost:8000/api/v1/redoc`  

## 1. Authentication Conventions

All protected endpoints require an `Authorization` header containing a valid Bearer JWT:
```http
Authorization: Bearer <access_token>
```

### Response Envelopes
- **Paginated List:**
  ```json
  {
    "items": [...],
    "page": 1,
    "page_size": 25,
    "total": 140
  }
  ```
- **Error Response:**
  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "Human-readable summary",
      "details": [],
      "request_id": "req-uuid"
    }
  }
  ```

---

## 2. Endpoints Inventory

| Method | Endpoint | Required Permission | Description |
|---|---|---|---|
| `POST` | `/auth/login` | Public | Authenticates user; returns JWT token, roles, and fine-grained permissions. |
| `POST` | `/auth/logout` | Authenticated | Terminates session; creates audit event. |
| `GET` | `/auth/me` | Authenticated | Current user profile, roles, and permissions. |
| `GET` | `/dashboard/summary` | `dashboard:view` | Real-time computed KPIs (parcels, datasets, quality metrics, recent jobs). |
| `GET` | `/datasets` | `dataset:view` | Paginated search of registered datasets. |
| `POST` | `/datasets` | `dataset:upload` | Register new dataset metadata. |
| `POST` | `/datasets/{id}/uploads` | `dataset:upload` | Multipart file upload (GeoJSON, CSV, Shapefile ZIP, GeoPackage). |
| `POST` | `/datasets/{id}/field-mapping` | `dataset:configure` | Save source-to-canonical schema mappings. |
| `POST` | `/datasets/{id}/process` | `dataset:process` | Runs validation, reprojection, staging, and publishing. |
| `GET` | `/jobs/{id}` | `job:view` | Inspect async processing status, counts, and logs. |
| `GET` | `/map/layers` | `layer:view` | List enabled vector/base layers. |
| `GET` | `/map/features` | `map:view` | Bounded spatial extent query (`min_lon, min_lat, max_lon, max_lat`). |
| `GET` | `/records/parcels` | `parcel:view` | Search parcels by code, label, or address. |
| `PATCH` | `/records/parcels/{id}` | `parcel:edit` | Update parcel attributes; creates immutable `RecordVersion`. |
| `GET` | `/records/parcels/{id}/versions` | `parcel:view_history` | Retrieve full version snapshot history. |
| `POST` | `/change-proposals` | `change:submit` | Submit reviewable change proposal. |
| `POST` | `/change-proposals/{id}/decision`| `change:review` | Approve or reject proposal with rationale. |
| `GET` | `/quality/issues` | `issue:view` | List and filter data quality issues. |
| `PATCH` | `/quality/issues/{id}` | `issue:manage` | Assign or resolve data quality issues. |
| `POST` | `/matching/jobs` | `matching:run` | Trigger automated cross-dataset candidate matching scan. |
| `GET` | `/matching/candidates` | `matching:view` | List explainable candidates with similarity scores. |
| `POST` | `/matching/candidates/{id}/decision`| `matching:review`| Human decision (accept/reject/defer) on candidate link. |
| `GET` | `/reports/quality` | `report:view` | Live calculated data quality compliance report. |
| `POST` | `/exports` | `export:create` | Generate GeoJSON or CSV export file. |
| `GET` | `/exports/{id}/download` | `export:view` | Download generated export artifact. |
| `GET` | `/admin/users` | `user:manage` | Manage application user accounts and roles. |
| `GET` | `/admin/audit-events` | `audit:view` | Immutable audit log of all security and data operations. |
| `GET` | `/health/live` | Public | Liveness probe. |
| `GET` | `/health/ready` | Public | Readiness probe (database and storage health). |
