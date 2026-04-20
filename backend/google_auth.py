"""
Google OAuth 2.0 flow + credential management for AssisTask.
REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
"""
import os
import json
from datetime import datetime, timezone, timedelta
from typing import Optional
from google_auth_oauthlib.flow import Flow
from google.oauth2.credentials import Credentials
from google.auth.transport.requests import Request as GoogleRequest

# All scopes AssisTask needs
SCOPES = [
    "openid",
    "https://www.googleapis.com/auth/userinfo.email",
    "https://www.googleapis.com/auth/userinfo.profile",
    "https://www.googleapis.com/auth/classroom.courses.readonly",
    "https://www.googleapis.com/auth/classroom.coursework.me",
    "https://www.googleapis.com/auth/classroom.student-submissions.me.readonly",
    "https://www.googleapis.com/auth/calendar",
    "https://www.googleapis.com/auth/calendar.events",
    "https://www.googleapis.com/auth/drive.readonly",
    "https://www.googleapis.com/auth/tasks",
]


def _client_config() -> dict:
    return {
        "web": {
            "client_id": os.environ["GOOGLE_CLIENT_ID"],
            "client_secret": os.environ["GOOGLE_CLIENT_SECRET"],
            "auth_uri": "https://accounts.google.com/o/oauth2/auth",
            "token_uri": "https://oauth2.googleapis.com/token",
            "auth_provider_x509_cert_url": "https://www.googleapis.com/oauth2/v1/certs",
        }
    }


def get_redirect_uri() -> str:
    # Frontend route that will capture the code and forward to backend
    return f"{os.environ['FRONTEND_URL'].rstrip('/')}/auth/google"


def build_flow(state: Optional[str] = None) -> Flow:
    flow = Flow.from_client_config(
        _client_config(),
        scopes=SCOPES,
        state=state,
        autogenerate_code_verifier=False,
    )
    flow.redirect_uri = get_redirect_uri()
    return flow


def exchange_code(code: str) -> dict:
    """Exchange auth code for tokens. Returns dict with credentials + user info."""
    flow = build_flow()
    flow.fetch_token(code=code)
    creds: Credentials = flow.credentials
    return credentials_to_dict(creds)


def credentials_to_dict(creds: Credentials) -> dict:
    return {
        "token": creds.token,
        "refresh_token": creds.refresh_token,
        "token_uri": creds.token_uri,
        "client_id": creds.client_id,
        "client_secret": creds.client_secret,
        "scopes": creds.scopes,
        "expiry": creds.expiry.isoformat() if creds.expiry else None,
    }


def credentials_from_dict(data: dict) -> Credentials:
    expiry = None
    if data.get("expiry"):
        try:
            expiry = datetime.fromisoformat(data["expiry"])
            if expiry.tzinfo is not None:
                expiry = expiry.replace(tzinfo=None)
        except Exception:
            expiry = None
    creds = Credentials(
        token=data.get("token"),
        refresh_token=data.get("refresh_token"),
        token_uri=data.get("token_uri"),
        client_id=data.get("client_id") or os.environ["GOOGLE_CLIENT_ID"],
        client_secret=data.get("client_secret") or os.environ["GOOGLE_CLIENT_SECRET"],
        scopes=data.get("scopes") or SCOPES,
    )
    creds.expiry = expiry
    return creds


async def get_refreshed_credentials(user_doc: dict, db) -> Credentials:
    """Return valid Credentials, refreshing if needed and persisting back."""
    creds = credentials_from_dict(user_doc["google_credentials"])
    if not creds.valid:
        if creds.expired and creds.refresh_token:
            creds.refresh(GoogleRequest())
            await db.users.update_one(
                {"id": user_doc["id"]},
                {"$set": {"google_credentials": credentials_to_dict(creds)}},
            )
        else:
            raise RuntimeError("Credentials invalid and cannot be refreshed")
    return creds
