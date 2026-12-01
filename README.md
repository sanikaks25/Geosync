# GeoSync — Land Record Management Platform

### Intelligent Integration and Harmonization of Multi-Source Geospatial Data for Urban Land Record Management

## 1. Project Overview

GeoSync is a web-based land record management platform developed to organize, compare, validate and manage urban land-related information obtained from multiple sources.

The platform brings together different forms of geographical and tabular records, including cadastral parcel information, municipal property tax registers and field survey data, within a centralized application environment.

It provides capabilities for dataset management, record matching, Bhoomi RTC validation, data quality assessment and administrative review. A structured, human-in-the-loop workflow enables authorized users to examine proposed changes and maintain traceability throughout the record management process.

GeoSync aims to improve the consistency, accessibility and reliability of land-related information through data integration, validation and controlled administrative workflows.

## 2. Technology Architecture

GeoSync follows a frontend-backend architecture supported by database management and geospatial processing technologies.

| Layer | Technologies |
|---|---|
| Frontend | React 18, TypeScript, Vite |
| UI and Styling | Tailwind CSS, CSS, Lucide Icons |
| Backend API | Python 3.13, FastAPI, Pydantic v2 |
| Database | PostgreSQL 16, PostGIS 3.4 |
| ORM | SQLAlchemy 2.0 |
| Spatial Processing | Shapely, PyProj, GeoPandas, Pyogrio |
| Local Spatial Engine | SQLite, Shapely, PyProj |
| Authentication | Argon2id password hashing |
| Authorization | Server-enforced Role-Based Access Control (RBAC) |
| Audit Management | Privacy-conscious hashed audit logging |
| Deployment | Docker Compose, Nginx |

The exact installed package versions and dependency requirements are maintained in `backend/requirements.txt` and `frontend/package.json`.

## 3. Key Features

### 3.1 Land Record Management

- Organize and manage land-related records from multiple sources.
- Maintain structured information about cadastral parcels and associated attributes.
- Access records through a centralized application interface.
- Support record examination and administrative data management.

### 3.2 Multi-Source Dataset Management

- Upload and manage geographical and tabular datasets.
- Organize cadastral, municipal and field survey information.
- Support schema mapping and coordinate reference system identification.
- Perform coordinate reference system reprojection where supported.
- Maintain information about uploaded datasets.

### 3.3 Land Record Matching

- Compare records obtained from different data sources.
- Identify potential matches between land records.
- Examine matching evidence and associated attributes.
- Highlight inconsistencies requiring further examination.
- Support candidate matching and review workflows.

### 3.4 Bhoomi RTC Validation

- Process uploaded RTC documents through a document extraction workflow.
- Extract relevant land-record information.
- Compare extracted information against available reference records.
- Perform supported spatial validation checks.
- Identify potential discrepancies between submitted and reference information.
- Present validation results for administrative examination.

### 3.5 Review and Approval Workflow

- Submit proposed changes for administrative review.
- Provide a dedicated review queue for authorized officers.
- Support approval and rejection of submitted proposals.
- Maintain historical information for traceability.
- Apply role-based permissions to review operations.

### 3.6 Data Quality Management

- Identify missing and inconsistent record information.
- Organize potential data quality issues.
- Support examination and resolution of identified issues.
- Maintain relevant quality information for administrative monitoring.

### 3.7 Reporting and Data Export

- Generate reports from available land records and datasets.
- Support CSV and GeoJSON exports where configured.
- Provide access to relevant validation and data quality information.
- Support structured examination of application records.

### 3.8 Authentication and Role-Based Access Control

- Provide role-based access to application features.
- Enforce permissions through backend authorization checks.
- Use Argon2id for password hashing.
- Maintain audit information for important application activities.
- Restrict administrative operations according to assigned user roles.

### 3.9 Light, Dark and System Theme Support

- Provide Light, Dark and System appearance preferences.
- Use Light Mode as the default for first-time visitors.
- Save selected preferences using browser local storage.
- Apply theme changes across application pages, tables, forms and dialogs.
- Respond to operating system appearance preferences when System Mode is selected.

## 4. Quick Start Guide

The following instructions describe how to configure and run GeoSync in a local development environment using Visual Studio Code or a terminal.

### 4.1 Prerequisites

Install the following tools:

- Python 3.13 or a compatible version.
- Node.js and npm.
- Git.
- PostgreSQL with PostGIS, when using the PostgreSQL configuration.
- Docker and Docker Compose, when using the container-based setup.

### 4.2 Clone the Repository

Open a terminal and execute:

```bash
git clone https://github.com/sanikaks25/Geosync.git
```

Navigate to the project directory:

```bash
cd Geosync
```

### 4.3 Configure Environment Variables

Create local environment files using the provided examples.

For Windows PowerShell:

```powershell
Copy-Item .env.example .env
Copy-Item frontend/.env.example frontend/.env
```

For Linux or macOS:

```bash
cp .env.example .env
cp frontend/.env.example frontend/.env
```

Update the environment variables according to your local database and application configuration.

Do not commit actual API keys, passwords or confidential configuration values to the repository.

### 4.4 Initialize the Database and Sample Records

From the project root, open a terminal and navigate to the backend directory:

```bash
cd backend
```

Run the database initialization and sample data seeding command:

```bash
python -m app.db.seed
```

Ensure that the configured database service is available before executing this command.

### 4.5 Start the Backend Server

From the backend directory, execute:

```bash
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

The backend API will be available at:

- **API Base URL:** http://127.0.0.1:8000
- **Interactive API Documentation:** http://127.0.0.1:8000/api/v1/docs

Keep this terminal running.

### 4.6 Start the Frontend Application

Open a separate terminal from the project root and navigate to the frontend directory:

```bash
cd frontend
```

Install the required dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

The frontend application will generally be accessible at:

**http://localhost:5173**

## 5. Light, Dark and System Theme System

GeoSync includes a theme management system that provides three appearance preferences.

| Theme | Description |
|---|---|
| Light | Standard light interface; default for first-time visitors |
| Dark | Dark interface with customized visual styling |
| System | Follows the operating system's appearance preference |

### Theme Implementation

- **Default Theme:** Light Mode is selected for first-time visitors.
- **Persistent Selection:** User preferences are stored in browser local storage using `geosync_theme_preference`.
- **Instant Updating:** Theme changes are applied without requiring a page reload.
- **System Preference Support:** System Mode responds to operating system changes through `prefers-color-scheme`.
- **Semantic Styling:** CSS variables such as `--background`, `--foreground`, `--surface`, `--border` and `--primary` maintain consistent styling.
- **Component Compatibility:** Theme preferences are reflected across tables, forms, dialogs and application components.

The implementation combines CSS variables with Tailwind CSS dark-mode utilities.

## 6. Demonstration Accounts and User Roles

GeoSync supports different user roles through its authentication and authorization system.

For local demonstration, the sign-in screen provides quick-login options for the configured demonstration roles.

The following table describes their intended responsibilities.

| User Role | Primary Permissions |
|---|---|
| Administrator | User management, audit logs, system settings, dataset management, matching and record access |
| Land-Record Officer | Review queue, change proposal approval, candidate match review and data issue resolution |
| GIS Analyst | Dataset uploads, schema mapping, CRS reprojection and candidate matching operations |
| Surveyor | Field survey file uploads and submission of change proposals |
| Viewer | Read-only access to available land records and quality reports |

Demonstration accounts are intended for local development and testing. Their credentials are not published in this repository.

Production deployments should use properly configured accounts, strong credentials and appropriate access policies.

## 7. Spatial Data Processing

Although the interactive Land Map interface has been removed from the web application, the platform can retain its supported backend geospatial processing capabilities.

The spatial processing layer uses relevant libraries to support operations involving geographical data.

### Processing Components

- **Shapely:** Geometry creation, manipulation and spatial operations.
- **PyProj:** Coordinate reference system transformations.
- **GeoPandas:** Geospatial data handling and analysis.
- **Pyogrio:** Geospatial file input and output.
- **PostGIS:** Spatial database operations when configured.
- **SQLite:** Portable local data storage and supported spatial workflows.

These components support backend processing and validation workflows where implemented. Their presence does not imply that an interactive map interface is available in the frontend.

## 8. Testing and Quality Verification

GeoSync includes automated backend tests and additional scripts for examining application workflows and access permissions.

Run the following commands from the appropriate project directories.

### 8.1 Frontend Build and Type Checking

From the frontend directory:

```bash
npm run build
```

This command builds the frontend application and performs the TypeScript compilation checks configured in the project.

### 8.2 Backend Automated Test Suite

From the backend directory:

```bash
pytest -v -W ignore
```

The automated tests cover application functionality, including:

- Liveness and readiness health endpoints.
- Authentication and token lifecycle.
- Role-Based Access Control permissions.
- Database dashboard metrics.
- Spatial extent queries.
- Parcel records and version history.
- Change proposal submission and approval.
- Candidate matching and evidence explanations.
- Data quality issue management and reports.
- GeoJSON and CSV exports.
- End-to-end application workflows.

Test results should be verified against the actual execution output.

### 8.3 Geospatial Pipeline Verification

With the backend server running, execute the following command from the backend directory:

```bash
python tests/verify_geospatial_pipeline.py
```

This script examines the configured geospatial processing workflow against the running application API.

### 8.4 Security and RBAC Verification

From the backend directory:

```bash
python tests/verify_security_audit.py
```

This script examines role-based permission enforcement across the configured user roles and helps identify authorization issues.

The results should be reviewed before considering the application ready for deployment.

## 9. Simple and Consistent Interface Language

GeoSync follows a straightforward language approach intended to make application functions understandable to municipal users and other stakeholders.

Examples of the terminology used include:

| Preferred Interface Label | Avoided Technical Expression |
|---|---|
| Land Records | Geospatial Asset Repository |
| Upload Dataset | Initiate Data Ingestion |
| Find Matching Records | Execute Matching Algorithm |
| Review Queue | Change Proposal Adjudication Pipeline |
| Data Issues | Resolve Data Quality Anomalies |
| View Reports | Unlock Actionable Insights |

This approach keeps navigation and application operations clear without requiring users to understand internal technical terminology.

## 10. Security and Data Protection

GeoSync incorporates authentication, role-based authorization and audit mechanisms to support controlled access to land-related information.

Important security considerations include:

- Store passwords using secure password hashing.
- Enforce role permissions on the backend rather than relying only on frontend visibility.
- Keep API keys and sensitive configuration values in environment files.
- Restrict database access to authorized application services.
- Avoid committing confidential documents and personal land records.
- Use separate credentials and configuration for production environments.
- Review audit information when examining important application activities.

The security of a deployed instance also depends on its infrastructure, configuration and operational practices.

## 11. Notice on Cadastral Records

GeoSync is designed to support land information management, data integration, record comparison, spatial processing and administrative review workflows.

The platform provides decision-support information for examining land records and identifying possible inconsistencies. Its outputs should not be interpreted as legal certification of ownership or title.

Certified legal title and changes to registered land rights must follow the applicable statutory registration procedures and the authority of the relevant cadastral jurisdiction.

## 12. Potential Future Enhancements

Possible areas for extending the platform include:

- Additional integration with authorized land-record information services.
- Improvements to RTC document extraction and validation.
- Expanded spatial comparison and analysis capabilities.
- Enhanced data quality reporting.
- Additional automated integration and security testing.
- Improved deployment monitoring and scalability.

## 13. Repository Information

**Project:** GeoSync — Land Record Management Platform

**GitHub Repository:** https://github.com/sanikaks25/Geosync

**Primary Purpose:** Multi-source land information integration, record management and validation.

---

*GeoSync provides a centralized environment for managing, comparing and validating urban land information through geospatial processing technologies and structured administrative workflows.*
