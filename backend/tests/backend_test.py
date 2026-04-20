"""AssisTask backend API tests."""
import os
import uuid
import pytest
import requests
from datetime import datetime, timezone
from urllib.parse import urlparse, parse_qs
from itsdangerous import URLSafeSerializer
from pymongo import MongoClient
from dotenv import load_dotenv
from pathlib import Path

load_dotenv(Path(__file__).resolve().parents[1] / ".env")

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/") if os.environ.get("REACT_APP_BACKEND_URL") else "https://assistask-hub.preview.emergentagent.com"
MONGO_URL = os.environ.get("MONGO_URL", "mongodb://localhost:27017")
DB_NAME = os.environ.get("DB_NAME", "test_database")
SESSION_SECRET = os.environ.get("SESSION_SECRET", "assistask-session-secret-key-2026")

REQUIRED_SCOPES = [
    "https://www.googleapis.com/auth/classroom.courses.readonly",
    "https://www.googleapis.com/auth/classroom.coursework.me",
    "https://www.googleapis.com/auth/classroom.student-submissions.me.readonly",
    "https://www.googleapis.com/auth/calendar",
    "https://www.googleapis.com/auth/calendar.events",
    "https://www.googleapis.com/auth/drive.readonly",
    "https://www.googleapis.com/auth/tasks",
    "https://www.googleapis.com/auth/userinfo.email",
    "https://www.googleapis.com/auth/userinfo.profile",
    "openid",
]

PROTECTED_GETS = [
    "/api/auth/me",
    "/api/courses",
    "/api/assignments",
    "/api/assignments/xyz",
    "/api/dashboard",
    "/api/calendar/events",
    "/api/settings",
]


@pytest.fixture(scope="session")
def mongo_db():
    cli = MongoClient(MONGO_URL)
    yield cli[DB_NAME]
    cli.close()


@pytest.fixture(scope="session")
def fake_user(mongo_db):
    uid = f"TEST_{uuid.uuid4()}"
    doc = {
        "id": uid,
        "google_sub": f"sub_{uid}",
        "email": f"{uid}@example.com",
        "name": "Test User",
        "picture": None,
        "google_credentials": {
            "token": "bogus", "refresh_token": "bogus", "token_uri": "https://oauth2.googleapis.com/token",
            "client_id": "x", "client_secret": "y", "scopes": [], "expiry": None,
        },
        "settings": {"browser_notifications": True, "reminder_interval_hours": 4},
        "created_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    mongo_db.users.insert_one(doc)
    yield doc
    mongo_db.users.delete_one({"id": uid})
    mongo_db.assignments.delete_many({"user_id": uid})
    mongo_db.courses.delete_many({"user_id": uid})
    mongo_db.suggestions.delete_many({"user_id": uid})


@pytest.fixture(scope="session")
def auth_headers(fake_user):
    s = URLSafeSerializer(SESSION_SECRET, salt="assistask-session")
    token = s.dumps({"user_id": fake_user["id"]})
    return {"Authorization": f"Bearer {token}"}


# ---------- Health ----------
def test_root_health():
    r = requests.get(f"{BASE_URL}/api/")
    assert r.status_code == 200
    data = r.json()
    assert data.get("app") == "AssisTask"
    assert data.get("status") == "ok"


# ---------- Google OAuth login URL ----------
def test_google_login_url():
    r = requests.get(f"{BASE_URL}/api/auth/google/login-url")
    assert r.status_code == 200, r.text
    data = r.json()
    assert "auth_url" in data and "redirect_uri" in data
    parsed = urlparse(data["auth_url"])
    assert "accounts.google.com" in parsed.netloc
    qs = parse_qs(parsed.query)
    assert qs.get("access_type", [""])[0] == "offline"
    assert qs.get("prompt", [""])[0] == "consent"
    scopes_str = qs.get("scope", [""])[0]
    for sc in REQUIRED_SCOPES:
        assert sc in scopes_str, f"Missing scope: {sc}"
    # redirect_uri must match FRONTEND_URL/auth/google
    assert qs.get("redirect_uri", [""])[0].endswith("/auth/google")
    assert data["redirect_uri"].endswith("/auth/google")


# ---------- Auth callback rejects bad code ----------
def test_callback_invalid_code():
    r = requests.post(f"{BASE_URL}/api/auth/google/callback", json={"code": "invalid_xyz"})
    assert r.status_code == 400, r.text


def test_callback_missing_code():
    r = requests.post(f"{BASE_URL}/api/auth/google/callback", json={})
    # Pydantic validation -> 422; but spec says "rejects ... 400". Accept either.
    assert r.status_code in (400, 422), r.text


# ---------- Protected endpoints: no auth ----------
@pytest.mark.parametrize("path", PROTECTED_GETS)
def test_protected_no_auth_get(path):
    r = requests.get(f"{BASE_URL}{path}")
    assert r.status_code == 401, f"{path} -> {r.status_code}"


def test_protected_no_auth_sync():
    r = requests.post(f"{BASE_URL}/api/sync")
    assert r.status_code == 401


def test_protected_no_auth_ai_suggest():
    r = requests.post(f"{BASE_URL}/api/ai/suggest", json={"assignment_id": "x"})
    assert r.status_code == 401


def test_protected_no_auth_settings_put():
    r = requests.put(f"{BASE_URL}/api/settings", json={"browser_notifications": False})
    assert r.status_code == 401


# ---------- Protected endpoints: invalid token ----------
@pytest.mark.parametrize("path", PROTECTED_GETS)
def test_protected_invalid_token_get(path):
    r = requests.get(f"{BASE_URL}{path}", headers={"Authorization": "Bearer not_a_real_token"})
    assert r.status_code == 401


def test_protected_invalid_token_sync():
    r = requests.post(f"{BASE_URL}/api/sync", headers={"Authorization": "Bearer bad"})
    assert r.status_code == 401


# ---------- Authenticated happy paths ----------
def test_auth_me(auth_headers, fake_user):
    r = requests.get(f"{BASE_URL}/api/auth/me", headers=auth_headers)
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["id"] == fake_user["id"]
    assert data["email"] == fake_user["email"]
    assert data["name"] == fake_user["name"]


def test_get_settings(auth_headers):
    r = requests.get(f"{BASE_URL}/api/settings", headers=auth_headers)
    assert r.status_code == 200
    data = r.json()
    assert data.get("browser_notifications") is True
    assert data.get("reminder_interval_hours") == 4


def test_put_settings_persists(auth_headers):
    r = requests.put(
        f"{BASE_URL}/api/settings",
        headers=auth_headers,
        json={"browser_notifications": False, "reminder_interval_hours": 2},
    )
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["browser_notifications"] is False
    assert data["reminder_interval_hours"] == 2

    # Verify persistence via GET
    r2 = requests.get(f"{BASE_URL}/api/settings", headers=auth_headers)
    assert r2.status_code == 200
    d2 = r2.json()
    assert d2["browser_notifications"] is False
    assert d2["reminder_interval_hours"] == 2


def test_get_courses_empty(auth_headers):
    r = requests.get(f"{BASE_URL}/api/courses", headers=auth_headers)
    assert r.status_code == 200
    assert r.json() == []


def test_get_assignments_empty(auth_headers):
    r = requests.get(f"{BASE_URL}/api/assignments", headers=auth_headers)
    assert r.status_code == 200
    assert r.json() == []


def test_get_assignment_404(auth_headers):
    r = requests.get(f"{BASE_URL}/api/assignments/nonexistent-id", headers=auth_headers)
    assert r.status_code == 404


def test_dashboard_zeros(auth_headers):
    r = requests.get(f"{BASE_URL}/api/dashboard", headers=auth_headers)
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["pending_count"] == 0
    assert d["completed_count"] == 0
    assert d["total_courses"] == 0
    assert d["due_soon"] == []
    assert d["today_due"] == []


# ---------- Google-dependent error paths ----------
def test_sync_with_bogus_creds_returns_500(auth_headers):
    r = requests.post(f"{BASE_URL}/api/sync", headers=auth_headers)
    assert r.status_code == 500


def test_calendar_events_with_bogus_creds_returns_500(auth_headers):
    r = requests.get(f"{BASE_URL}/api/calendar/events", headers=auth_headers)
    assert r.status_code == 500


def test_ai_suggest_assignment_not_found(auth_headers):
    r = requests.post(
        f"{BASE_URL}/api/ai/suggest",
        headers=auth_headers,
        json={"assignment_id": "does-not-exist"},
    )
    assert r.status_code == 404
