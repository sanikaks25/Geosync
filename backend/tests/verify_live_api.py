import urllib.request
import json
import sys

def run_checks():
    login_data = json.dumps({'email': 'admin@geosync.local', 'password': 'GeoSyncAdmin2026!'}).encode()
    req = urllib.request.Request('http://127.0.0.1:8000/api/v1/auth/login', data=login_data, headers={'Content-Type': 'application/json'})
    res = urllib.request.urlopen(req)
    token = json.loads(res.read().decode())['access_token']
    headers = {'Authorization': f'Bearer {token}', 'Content-Type': 'application/json'}

    tests = [
        ('/api/v1/auth/me', 'GET', None),
        ('/api/v1/dashboard/summary', 'GET', None),
        ('/api/v1/map/layers', 'GET', None),
        ('/api/v1/map/features?min_lon=72.87&min_lat=19.07&max_lon=72.89&max_lat=19.09', 'GET', None),
        ('/api/v1/records/parcels?page=1&page_size=5', 'GET', None),
        ('/api/v1/datasets?page=1&page_size=5', 'GET', None),
        ('/api/v1/matching/candidates?page=1&page_size=5', 'GET', None),
        ('/api/v1/quality/issues?page=1&page_size=5', 'GET', None),
        ('/api/v1/change-proposals', 'GET', None),
        ('/api/v1/reports/quality', 'GET', None),
        ('/api/v1/exports', 'POST', json.dumps({'format': 'geojson'}).encode()),
        ('/api/v1/admin/users', 'GET', None),
        ('/api/v1/admin/audit-events', 'GET', None),
        ('/api/v1/notifications', 'GET', None),
    ]

    all_passed = True
    for ep, method, body in tests:
        clean_name = ep.split('?')[0]
        try:
            r = urllib.request.Request(f'http://127.0.0.1:8000{ep}', data=body, headers=headers, method=method)
            resp = urllib.request.urlopen(r)
            data = resp.read()
            print(f'[PASS] {method} {clean_name} -> HTTP {resp.status} ({len(data)} bytes)')
        except Exception as e:
            print(f'[FAIL] {method} {clean_name} -> {e}')
            all_passed = False

    if not all_passed:
        sys.exit(1)
    print("\n>>> ALL 14 CORE API ENDPOINTS VERIFIED OPERATIONAL ON LIVE SERVER! <<<")

if __name__ == '__main__':
    run_checks()
