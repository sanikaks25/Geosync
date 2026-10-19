from typing import Dict, List, Set

# Standard system permissions according to GeoSync Blueprint Section 4 & 12
PERMISSIONS: Dict[str, str] = {
    # Auth & Users
    "user:manage": "Create, disable and assign roles to users",
    "user:view": "View user profiles and role assignments",
    "audit:view": "Search and inspect system audit events",
    "system:configure": "Modify system settings and CRS defaults",
    
    # Datasets & Ingestion
    "dataset:view": "View dataset catalogue and dataset details",
    "dataset:upload": "Upload new dataset files",
    "dataset:configure": "Configure field mapping and CRS settings",
    "dataset:process": "Trigger validation, staging and publish jobs",
    "dataset:delete": "Archive or delete datasets",
    "job:view": "View async job status, counts and logs",
    "job:cancel": "Cancel ongoing processing jobs",
    
    # Map & Layers
    "map:view": "Query map features within spatial extent",
    "layer:view": "List and inspect map layer definitions",
    "layer:manage": "Configure and publish map layers",
    
    # Parcels & Records
    "parcel:view": "Search and inspect parcel and property records",
    "parcel:create": "Create new parcel drafts",
    "parcel:edit": "Edit parcel attributes and proposed geometry",
    "parcel:view_history": "Inspect version history and snapshots",
    "change:submit": "Submit change proposals for review",
    "change:review": "Approve or reject proposed record changes",
    
    # Matching & Quality
    "matching:run": "Queue intelligent candidate matching jobs",
    "matching:view": "List and inspect candidate matches and evidence",
    "matching:review": "Accept, reject or defer candidate match links",
    "issue:view": "List and inspect data quality issues",
    "issue:manage": "Assign, update state or resolve data quality issues",
    
    # Reports & Exports
    "dashboard:view": "View dashboard KPIs and summary analytics",
    "report:view": "Compute and view data quality and progress reports",
    "export:create": "Trigger permission-checked data export jobs",
    "export:view": "Download completed export files",
}

# Role to Permissions matrix
DEFAULT_ROLE_PERMISSIONS: Dict[str, List[str]] = {
    "Administrator": list(PERMISSIONS.keys()),
    
    "Land-Record Officer": [
        "dashboard:view",
        "dataset:view",
        "job:view",
        "map:view",
        "layer:view",
        "parcel:view",
        "parcel:create",
        "parcel:edit",
        "parcel:view_history",
        "change:submit",
        "change:review",
        "matching:view",
        "matching:review",
        "issue:view",
        "issue:manage",
        "report:view",
        "export:create",
        "export:view",
    ],
    
    "GIS Analyst": [
        "dashboard:view",
        "dataset:view",
        "dataset:upload",
        "dataset:configure",
        "dataset:process",
        "job:view",
        "job:cancel",
        "map:view",
        "layer:view",
        "layer:manage",
        "parcel:view",
        "parcel:edit",
        "parcel:view_history",
        "change:submit",
        "matching:run",
        "matching:view",
        "issue:view",
        "issue:manage",
        "report:view",
        "export:create",
        "export:view",
    ],
    
    "Surveyor": [
        "dashboard:view",
        "dataset:view",
        "dataset:upload",
        "job:view",
        "map:view",
        "layer:view",
        "parcel:view",
        "parcel:create",
        "change:submit",
        "issue:view",
        "report:view",
    ],
    
    "Read-Only Viewer": [
        "dashboard:view",
        "dataset:view",
        "map:view",
        "layer:view",
        "parcel:view",
        "parcel:view_history",
        "report:view",
    ],
}

def get_role_permissions(role_name: str) -> Set[str]:
    return set(DEFAULT_ROLE_PERMISSIONS.get(role_name, []))

def roles_to_permissions(role_names: List[str]) -> Set[str]:
    perms = set()
    for role in role_names:
        perms.update(get_role_permissions(role))
    return perms
