"""AssisTask FastAPI server."""
import os
import uuid
import logging
from datetime import datetime, timezone, timedelta
from pathlib import Path
from typing import Optional, List

from fastapi import FastAPI, APIRouter, Depends, HTTPException, Header, Request, BackgroundTasks
from fastapi.responses import RedirectResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel
from itsdangerous import URLSafeSerializer

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

from google_auth import build_flow, exchange_code, get_refreshed_credentials, get_redirect_uri
from google_services import (
    list_calendar_events,
    download_drive_file,
)
from ai_service import generate_assignment_suggestion, extract_pdf_text
from sync_service import full_sync
from models import (
    UserPublic,
    AuthCallbackRequest,
    AuthResponse,
    SuggestionRequest,
    SuggestionResponse,
    SyncResponse,
)

# ---------------------------------------------------------------------------
# DB + app setup
# ---------------------------------------------------------------------------
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

app = FastAPI(title="AssisTask API")
api_router = APIRouter(prefix="/api")

serializer = URLSafeSerializer(os.environ["SESSION_SECRET"], salt="assistask-session")

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger("assistask")


# ---------------------------------------------------------------------------
# Auth helpers
# ---------------------------------------------------------------------------
def make_session_token(user_id: str) -> str:
    return serializer.dumps({"user_id": user_id})


def parse_session_token(token: str) -> Optional[str]:
    try:
        data = serializer.loads(token)
        return data.get("user_id")
    except Exception:
        return None


async def get_current_user(authorization: Optional[str] = Header(None)) -> dict:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing bearer token")
    token = authorization.split(" ", 1)[1]
    user_id = parse_session_token(token)
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid session")
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user


# ---------------------------------------------------------------------------
# Health
# ---------------------------------------------------------------------------
@api_router.get("/")
async def root():
    return {"app": "AssisTask", "status": "ok"}


# ---------------------------------------------------------------------------
# Auth routes
# ---------------------------------------------------------------------------
@api_router.get("/auth/google/login-url")
async def google_login_url():
    """Returns the Google OAuth authorization URL for the frontend to redirect to."""
    flow = build_flow()
    auth_url, state = flow.authorization_url(
        access_type="offline",
        prompt="consent",
        include_granted_scopes="true",
    )
    return {"auth_url": auth_url, "state": state, "redirect_uri": get_redirect_uri()}


@api_router.post("/auth/google/callback", response_model=AuthResponse)
async def google_callback(payload: AuthCallbackRequest):
    """Exchange auth code for tokens, create/update user, return session token."""
    try:
        cred_dict = exchange_code(payload.code)
    except Exception as e:
        logger.exception("Token exchange failed")
        raise HTTPException(status_code=400, detail=f"OAuth exchange failed: {e}")

    # Fetch user info
    from googleapiclient.discovery import build
    from google_auth import credentials_from_dict
    creds = credentials_from_dict(cred_dict)
    oauth2 = build("oauth2", "v2", credentials=creds, cache_discovery=False)
    try:
        info = oauth2.userinfo().get().execute()
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Cannot fetch user info: {e}")

    google_sub = info.get("id")
    email = info.get("email")
    name = info.get("name") or (email or "").split("@")[0]
    picture = info.get("picture")

    existing = await db.users.find_one({"google_sub": google_sub}, {"_id": 0})
    if existing:
        # preserve refresh token if new response missing
        if not cred_dict.get("refresh_token") and existing.get("google_credentials", {}).get("refresh_token"):
            cred_dict["refresh_token"] = existing["google_credentials"]["refresh_token"]
        await db.users.update_one(
            {"id": existing["id"]},
            {"$set": {
                "email": email,
                "name": name,
                "picture": picture,
                "google_credentials": cred_dict,
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }},
        )
        user_id = existing["id"]
    else:
        user_id = str(uuid.uuid4())
        await db.users.insert_one({
            "id": user_id,
            "google_sub": google_sub,
            "email": email,
            "name": name,
            "picture": picture,
            "google_credentials": cred_dict,
            "settings": {"browser_notifications": True, "reminder_interval_hours": 4},
            "created_at": datetime.now(timezone.utc).isoformat(),
            "updated_at": datetime.now(timezone.utc).isoformat(),
        })

    token = make_session_token(user_id)
    return AuthResponse(
        session_token=token,
        user=UserPublic(id=user_id, email=email, name=name, picture=picture),
    )


@api_router.get("/auth/me", response_model=UserPublic)
async def me(user: dict = Depends(get_current_user)):
    return UserPublic(id=user["id"], email=user["email"], name=user["name"], picture=user.get("picture"))


@api_router.post("/auth/logout")
async def logout(user: dict = Depends(get_current_user)):
    return {"ok": True}


# ---------------------------------------------------------------------------
# Sync
# ---------------------------------------------------------------------------
@api_router.post("/sync", response_model=SyncResponse)
async def trigger_sync(user: dict = Depends(get_current_user)):
    try:
        stats = await full_sync(user, db)
    except Exception as e:
        logger.exception("Sync failed")
        raise HTTPException(status_code=500, detail=f"Sync failed: {e}")
    return SyncResponse(**stats)


# ---------------------------------------------------------------------------
# Data read endpoints
# ---------------------------------------------------------------------------
@api_router.get("/courses")
async def get_courses(user: dict = Depends(get_current_user)):
    cursor = db.courses.find({"user_id": user["id"]}, {"_id": 0, "user_id": 0})
    return await cursor.to_list(500)


@api_router.get("/assignments")
async def get_assignments(
    state: Optional[str] = None,
    course_id: Optional[str] = None,
    user: dict = Depends(get_current_user),
):
    query = {"user_id": user["id"]}
    if state:
        query["state"] = state
    if course_id:
        query["course_id"] = course_id
    cursor = db.assignments.find(query, {"_id": 0, "user_id": 0}).sort("due_at", 1)
    return await cursor.to_list(1000)


@api_router.get("/assignments/{assignment_id}")
async def get_assignment(assignment_id: str, user: dict = Depends(get_current_user)):
    doc = await db.assignments.find_one(
        {"user_id": user["id"], "id": assignment_id}, {"_id": 0, "user_id": 0}
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Assignment not found")
    return doc


class DashboardResponse(BaseModel):
    pending_count: int
    completed_count: int
    due_soon: List[dict]
    today_due: List[dict]
    total_courses: int
    last_sync_at: Optional[str] = None


@api_router.get("/dashboard", response_model=DashboardResponse)
async def dashboard(user: dict = Depends(get_current_user)):
    pending = await db.assignments.count_documents({"user_id": user["id"], "state": "pending"})
    completed = await db.assignments.count_documents({"user_id": user["id"], "state": "completed"})
    courses = await db.courses.count_documents({"user_id": user["id"]})
    now = datetime.now(timezone.utc)
    soon = now + timedelta(days=7)
    today_end = (now.replace(hour=23, minute=59, second=59))
    due_soon_cursor = db.assignments.find(
        {"user_id": user["id"], "state": "pending", "due_at": {"$gte": now.isoformat(), "$lte": soon.isoformat()}},
        {"_id": 0, "user_id": 0},
    ).sort("due_at", 1).limit(10)
    today_cursor = db.assignments.find(
        {"user_id": user["id"], "state": "pending", "due_at": {"$gte": now.isoformat(), "$lte": today_end.isoformat()}},
        {"_id": 0, "user_id": 0},
    ).sort("due_at", 1).limit(20)
    return DashboardResponse(
        pending_count=pending,
        completed_count=completed,
        total_courses=courses,
        due_soon=await due_soon_cursor.to_list(20),
        today_due=await today_cursor.to_list(20),
        last_sync_at=user.get("last_sync_at"),
    )


# ---------------------------------------------------------------------------
# Calendar
# ---------------------------------------------------------------------------
@api_router.get("/calendar/events")
async def calendar_events(
    start: Optional[str] = None,
    end: Optional[str] = None,
    user: dict = Depends(get_current_user),
):
    now = datetime.now(timezone.utc)
    start_dt = start or (now - timedelta(days=30)).isoformat()
    end_dt = end or (now + timedelta(days=90)).isoformat()
    try:
        creds = await get_refreshed_credentials(user, db)
        events = list_calendar_events(creds, start_dt, end_dt)
    except Exception as e:
        logger.exception("Calendar fetch failed")
        raise HTTPException(status_code=500, detail=str(e))
    slim = [
        {
            "id": e.get("id"),
            "summary": e.get("summary"),
            "description": e.get("description"),
            "start": e.get("start", {}).get("dateTime") or e.get("start", {}).get("date"),
            "end": e.get("end", {}).get("dateTime") or e.get("end", {}).get("date"),
            "htmlLink": e.get("htmlLink"),
            "colorId": e.get("colorId"),
        }
        for e in events
    ]
    return slim


# ---------------------------------------------------------------------------
# AI Suggestion
# ---------------------------------------------------------------------------
@api_router.post("/ai/suggest", response_model=SuggestionResponse)
async def ai_suggest(payload: SuggestionRequest, user: dict = Depends(get_current_user)):
    assignment = await db.assignments.find_one(
        {"user_id": user["id"], "id": payload.assignment_id}, {"_id": 0}
    )
    if not assignment:
        raise HTTPException(status_code=404, detail="Assignment not found")

    # Check cache
    cached = await db.suggestions.find_one(
        {"user_id": user["id"], "assignment_id": payload.assignment_id}, {"_id": 0}
    )
    if cached and cached.get("suggestion"):
        return SuggestionResponse(assignment_id=payload.assignment_id, suggestion=cached["suggestion"])

    # Pull PDFs from Drive if present
    materials_text_parts = []
    try:
        creds = await get_refreshed_credentials(user, db)
        for m in assignment.get("materials", [])[:3]:
            drive_file = m.get("driveFile", {}).get("driveFile") or m.get("driveFile")
            file_id = None
            if isinstance(drive_file, dict):
                file_id = drive_file.get("id")
            if not file_id:
                continue
            try:
                data, fname = download_drive_file(creds, file_id)
                if fname.lower().endswith(".pdf") or data[:4] == b"%PDF":
                    txt = extract_pdf_text(data)
                    if txt:
                        materials_text_parts.append(f"--- {fname} ---\n{txt}")
            except Exception as ex:
                logger.warning(f"Drive fetch failed for {file_id}: {ex}")
    except Exception as e:
        logger.warning(f"Material extraction skipped: {e}")

    materials_text = "\n\n".join(materials_text_parts)[:30000]

    try:
        suggestion = await generate_assignment_suggestion(
            session_id=f"{user['id']}:{payload.assignment_id}",
            title=assignment["title"],
            description=assignment.get("description", ""),
            course_name=assignment.get("course_name", ""),
            materials_text=materials_text,
        )
    except Exception as e:
        logger.exception("AI suggestion failed")
        raise HTTPException(status_code=500, detail=f"AI failed: {e}")

    await db.suggestions.update_one(
        {"user_id": user["id"], "assignment_id": payload.assignment_id},
        {"$set": {
            "user_id": user["id"],
            "assignment_id": payload.assignment_id,
            "suggestion": suggestion,
            "created_at": datetime.now(timezone.utc).isoformat(),
        }},
        upsert=True,
    )

    return SuggestionResponse(assignment_id=payload.assignment_id, suggestion=suggestion)


# ---------------------------------------------------------------------------
# Settings
# ---------------------------------------------------------------------------
class SettingsUpdate(BaseModel):
    browser_notifications: Optional[bool] = None
    reminder_interval_hours: Optional[int] = None


@api_router.get("/settings")
async def get_settings(user: dict = Depends(get_current_user)):
    return user.get("settings", {"browser_notifications": True, "reminder_interval_hours": 4})


@api_router.put("/settings")
async def update_settings(payload: SettingsUpdate, user: dict = Depends(get_current_user)):
    current = user.get("settings", {})
    data = payload.model_dump(exclude_none=True)
    current.update(data)
    await db.users.update_one({"id": user["id"]}, {"$set": {"settings": current}})
    return current


# ---------------------------------------------------------------------------
# Mount
# ---------------------------------------------------------------------------
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
