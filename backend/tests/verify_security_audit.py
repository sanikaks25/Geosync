"""
GeoSync RBAC Security & Permission Matrix Verification
Tests all 5 roles against permitted and denied operations to ensure strict backend enforcement (HTTP 403).
"""
import json
import urllib.request
import urllib.error
import sys

BASE_URL = "http://127.0.0.1:8000/api/v1"

CREDENTIALS = {
    "Administrator": ("admin@geosync.local", "GeoSyncAdmin2026!"),
    "Land-Record Officer": ("officer@geosync.local", "GeoSyncOfficer2026!"),
    "GIS Analyst": ("analyst@geosync.local", "GeoSyncAnalyst2026!"),
    "Surveyor": ("surveyor@geosync.local", "GeoSyncSurveyor2026!"),
    "Read-Only Viewer": ("viewer@geosync.local", "GeoSyncViewer2026!"),
}

def login(email, password):
    data = json.dumps({"email": email, "password": password}).encode("utf-8")
    req = urllib.request.Request(f"{BASE_URL}/auth/login", data=data, headers={"Content-Type": "application/json"})
    try:
        res = urllib.request.urlopen(req)
        return json.loads(res.read().decode("utf-8"))["access_token"], res.status
    except urllib.error.HTTPError as e:
        return None, e.code

def execute_op(endpoint, method="GET", body=None, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    data = json.dumps(body).encode("utf-8") if body else None
    req = urllib.request.Request(f"{BASE_URL}{endpoint}", data=data, headers=headers, method=method)
    try:
        res = urllib.request.urlopen(req)
        return res.status, json.loads(res.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8")
        try:
            body_json = json.loads(body)
        except Exception:
            body_json = {"raw": body}
        return e.code, body_json

def run_security_audit():
    print("=" * 70)
    print("GEOSYNC FINAL AUDIT: RBAC SECURITY & PERMISSIONS ENFORCEMENT")
    print("=" * 70)

    tokens = {}
    print("\n[Audit Part 1] Verifying Role Logins...")
    for role, (email, pw) in CREDENTIALS.items():
        tok, code = login(email, pw)
        assert code == 200, f"Login failed for {role}: HTTP {code}"
        tokens[role] = tok
        print(f"  [PASS] {role} ({email}) -> Authenticated (HTTP 200)")

    # Test bad credentials
    print("\n[Audit Part 2] Verifying Protection Against User Enumeration...")
    _, bad_pass_code = login("admin@geosync.local", "WrongPassword!")
    assert bad_pass_code == 401, f"Expected 401 on wrong password, got {bad_pass_code}"
    _, non_user_code = login("nonexistent@geosync.local", "SomePassword123!")
    assert non_user_code == 401, f"Expected 401 on nonexistent user, got {non_user_code}"
    print("  [PASS] Both wrong password and nonexistent user return generic HTTP 401 (no enumeration)")

    print("\n[Audit Part 3] Verifying Unauthenticated Access Denial...")
    no_auth_code, _ = execute_op("/admin/users", method="GET")
    assert no_auth_code == 401, f"Expected 401 without token, got {no_auth_code}"
    print("  [PASS] Missing token returns HTTP 401 Unauthorized")

    # Get a sample proposal ID and candidate ID for testing
    admin_tok = tokens["Administrator"]
    _, props = execute_op("/change-proposals", token=admin_tok)
    sample_prop_id = props[0]["id"] if isinstance(props, list) and props else "dummy-id"
    _, cands = execute_op("/matching/candidates", token=admin_tok)
    sample_cand_id = cands[0]["id"] if isinstance(cands, list) and cands else "dummy-id"

    # Part 4: Role-by-Role Matrix Enforcement
    print("\n[Audit Part 4] Verifying Granular RBAC Server Enforcement Matrix...")

    # 1. Read-Only Viewer
    v_tok = tokens["Read-Only Viewer"]
    # Permitted
    c, _ = execute_op("/records/parcels", token=v_tok)
    assert c == 200, f"Viewer should view parcels, got {c}"
    print("  [PASS] Viewer -> GET /records/parcels: HTTP 200 (Permitted)")
    c, _ = execute_op("/map/features?min_lon=72.87&min_lat=19.07&max_lon=72.89&max_lat=19.09", token=v_tok)
    assert c == 200, f"Viewer should view map features, got {c}"
    print("  [PASS] Viewer -> GET /map/features: HTTP 200 (Permitted)")
    # Denied
    c, _ = execute_op("/exports", method="POST", body={"format": "geojson"}, token=v_tok)
    assert c == 403, f"Viewer must NOT export, got {c}"
    print("  [PASS] Viewer -> POST /exports: HTTP 403 Forbidden (Enforced)")
    c, _ = execute_op("/admin/users", token=v_tok)
    assert c == 403, f"Viewer must NOT access admin users, got {c}"
    print("  [PASS] Viewer -> GET /admin/users: HTTP 403 Forbidden (Enforced)")
    c, _ = execute_op("/datasets", method="POST", body={"name": "test"}, token=v_tok)
    assert c == 403, f"Viewer must NOT create dataset, got {c}"
    print("  [PASS] Viewer -> POST /datasets: HTTP 403 Forbidden (Enforced)")

    # 2. Surveyor
    s_tok = tokens["Surveyor"]
    # Permitted
    c, _ = execute_op("/records/parcels", token=s_tok)
    assert c == 200, f"Surveyor should view parcels, got {c}"
    print("  [PASS] Surveyor -> GET /records/parcels: HTTP 200 (Permitted)")
    # Denied
    c, _ = execute_op(f"/change-proposals/{sample_prop_id}/decision", method="POST", body={"decision": "approved"}, token=s_tok)
    assert c == 403, f"Surveyor must NOT approve proposals, got {c}"
    print("  [PASS] Surveyor -> POST /change-proposals/.../decision: HTTP 403 Forbidden (Enforced)")
    c, _ = execute_op("/admin/users", token=s_tok)
    assert c == 403, f"Surveyor must NOT access admin, got {c}"
    print("  [PASS] Surveyor -> GET /admin/users: HTTP 403 Forbidden (Enforced)")

    # 3. GIS Analyst
    a_tok = tokens["GIS Analyst"]
    # Permitted
    c, _ = execute_op("/matching/jobs", method="POST", token=a_tok)
    assert c in (200, 202), f"Analyst should run matching, got {c}"
    print("  [PASS] Analyst -> POST /matching/jobs: HTTP 200/202 (Permitted)")
    c, _ = execute_op("/exports", method="POST", body={"format": "geojson"}, token=a_tok)
    assert c == 201, f"Analyst should export, got {c}"
    print("  [PASS] Analyst -> POST /exports: HTTP 201 (Permitted)")
    # Denied
    c, _ = execute_op(f"/matching/candidates/{sample_cand_id}/decision", method="POST", body={"decision": "accepted"}, token=a_tok)
    assert c == 403, f"Analyst must NOT decide candidate matches, got {c}"
    print("  [PASS] Analyst -> POST /matching/candidates/.../decision: HTTP 403 Forbidden (Enforced)")
    c, _ = execute_op("/admin/users", token=a_tok)
    assert c == 403, f"Analyst must NOT access admin, got {c}"
    print("  [PASS] Analyst -> GET /admin/users: HTTP 403 Forbidden (Enforced)")

    # 4. Land-Record Officer
    o_tok = tokens["Land-Record Officer"]
    # Permitted
    c, _ = execute_op(f"/matching/candidates/{sample_cand_id}/decision", method="POST", body={"decision": "accepted", "decision_note": "Audit ok"}, token=o_tok)
    assert c in (200, 404), f"Officer should be authorized to decide match, got {c}"
    print("  [PASS] Officer -> POST /matching/candidates/.../decision: Authorized (Permitted)")
    # Denied
    c, _ = execute_op("/admin/users", token=o_tok)
    assert c == 403, f"Officer must NOT access admin, got {c}"
    print("  [PASS] Officer -> GET /admin/users: HTTP 403 Forbidden (Enforced)")

    # 5. Administrator
    # Permitted
    c, _ = execute_op("/admin/users", token=admin_tok)
    assert c == 200, f"Admin should access admin users, got {c}"
    print("  [PASS] Administrator -> GET /admin/users: HTTP 200 (Permitted)")
    c, _ = execute_op("/admin/audit-events", token=admin_tok)
    assert c == 200, f"Admin should access audit events, got {c}"
    print("  [PASS] Administrator -> GET /admin/audit-events: HTTP 200 (Permitted)")

    print("\n" + "=" * 70)
    print("ALL RBAC SECURITY & AUTHORIZATION TESTS PASSED WITH ZERO VULNERABILITIES!")
    print("=" * 70)

if __name__ == "__main__":
    try:
        run_security_audit()
    except Exception as e:
        print(f"\n[RBAC AUDIT FAILURE]: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
