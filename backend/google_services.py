"""Google API service wrappers for Classroom, Calendar, Tasks, Drive."""
import io
from datetime import datetime, timezone
from typing import Optional
from googleapiclient.discovery import build
from googleapiclient.http import MediaIoBaseDownload
from google.oauth2.credentials import Credentials


def classroom(creds: Credentials):
    return build("classroom", "v1", credentials=creds, cache_discovery=False)


def calendar(creds: Credentials):
    return build("calendar", "v3", credentials=creds, cache_discovery=False)


def tasks_api(creds: Credentials):
    return build("tasks", "v1", credentials=creds, cache_discovery=False)


def drive(creds: Credentials):
    return build("drive", "v3", credentials=creds, cache_discovery=False)


def list_courses(creds: Credentials) -> list:
    svc = classroom(creds)
    res = svc.courses().list(courseStates=["ACTIVE"], pageSize=100).execute()
    return res.get("courses", [])


def list_coursework(creds: Credentials, course_id: str) -> list:
    svc = classroom(creds)
    res = svc.courses().courseWork().list(courseId=course_id, pageSize=100).execute()
    return res.get("courseWork", [])


def list_submissions(creds: Credentials, course_id: str, coursework_id: str) -> list:
    svc = classroom(creds)
    res = (
        svc.courses()
        .courseWork()
        .studentSubmissions()
        .list(courseId=course_id, courseWorkId=coursework_id, userId="me")
        .execute()
    )
    return res.get("studentSubmissions", [])


def coursework_due_datetime(cw: dict) -> Optional[datetime]:
    dd = cw.get("dueDate")
    dt = cw.get("dueTime") or {}
    if not dd:
        return None
    try:
        return datetime(
            year=dd["year"],
            month=dd["month"],
            day=dd["day"],
            hour=dt.get("hours", 23),
            minute=dt.get("minutes", 59),
            tzinfo=timezone.utc,
        )
    except Exception:
        return None


def create_calendar_event(creds: Credentials, summary: str, description: str, start_iso: str, end_iso: str) -> dict:
    svc = calendar(creds)
    body = {
        "summary": summary,
        "description": description,
        "start": {"dateTime": start_iso, "timeZone": "UTC"},
        "end": {"dateTime": end_iso, "timeZone": "UTC"},
        "reminders": {"useDefault": False, "overrides": [{"method": "popup", "minutes": 60}]},
        "colorId": "11",
    }
    return svc.events().insert(calendarId="primary", body=body).execute()


def delete_calendar_event(creds: Credentials, event_id: str) -> None:
    svc = calendar(creds)
    try:
        svc.events().delete(calendarId="primary", eventId=event_id).execute()
    except Exception:
        pass


def list_calendar_events(creds: Credentials, time_min_iso: str, time_max_iso: str) -> list:
    svc = calendar(creds)
    res = (
        svc.events()
        .list(
            calendarId="primary",
            timeMin=time_min_iso,
            timeMax=time_max_iso,
            singleEvents=True,
            orderBy="startTime",
            maxResults=250,
        )
        .execute()
    )
    return res.get("items", [])


def download_drive_file(creds: Credentials, file_id: str) -> tuple[bytes, str]:
    svc = drive(creds)
    meta = svc.files().get(fileId=file_id, fields="name,mimeType").execute()
    mime = meta.get("mimeType", "")
    name = meta.get("name", "file")
    # Google-native docs must be exported
    if mime.startswith("application/vnd.google-apps"):
        export_mime = "application/pdf"
        request = svc.files().export_media(fileId=file_id, mimeType=export_mime)
        mime = export_mime
    else:
        request = svc.files().get_media(fileId=file_id)
    fh = io.BytesIO()
    downloader = MediaIoBaseDownload(fh, request)
    done = False
    while not done:
        _, done = downloader.next_chunk()
    return fh.getvalue(), name


def list_task_lists(creds: Credentials) -> list:
    svc = tasks_api(creds)
    return svc.tasklists().list().execute().get("items", [])


def get_default_tasklist_id(creds: Credentials) -> str:
    lists = list_task_lists(creds)
    if lists:
        return lists[0]["id"]
    svc = tasks_api(creds)
    created = svc.tasklists().insert(body={"title": "AssisTask"}).execute()
    return created["id"]


def create_task(creds: Credentials, tasklist_id: str, title: str, notes: str, due_iso: Optional[str]) -> dict:
    svc = tasks_api(creds)
    body = {"title": title, "notes": notes}
    if due_iso:
        body["due"] = due_iso
    return svc.tasks().insert(tasklist=tasklist_id, body=body).execute()


def complete_task(creds: Credentials, tasklist_id: str, task_id: str) -> None:
    svc = tasks_api(creds)
    try:
        svc.tasks().patch(
            tasklist=tasklist_id, task=task_id, body={"status": "completed"}
        ).execute()
    except Exception:
        pass


def delete_task(creds: Credentials, tasklist_id: str, task_id: str) -> None:
    svc = tasks_api(creds)
    try:
        svc.tasks().delete(tasklist=tasklist_id, task=task_id).execute()
    except Exception:
        pass
