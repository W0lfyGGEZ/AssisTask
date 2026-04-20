"""Sync engine: pulls classroom data, writes to calendar + tasks, marks completed, removes."""
import uuid
from datetime import datetime, timezone, timedelta
from typing import Optional

from google_auth import get_refreshed_credentials
from google_services import (
    list_courses,
    list_coursework,
    list_submissions,
    coursework_due_datetime,
    create_calendar_event,
    delete_calendar_event,
    create_task,
    complete_task,
    delete_task,
    get_default_tasklist_id,
)


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


async def full_sync(user_doc: dict, db) -> dict:
    """Pull Classroom courses + coursework, sync Calendar events + Google Tasks."""
    creds = await get_refreshed_credentials(user_doc, db)
    user_id = user_doc["id"]

    stats = {"courses": 0, "assignments": 0, "completed": 0, "new_events": 0, "removed_events": 0}

    try:
        tasklist_id = get_default_tasklist_id(creds)
    except Exception:
        tasklist_id = None

    courses = list_courses(creds)
    stats["courses"] = len(courses)

    # Cache courses
    await db.courses.delete_many({"user_id": user_id})
    if courses:
        await db.courses.insert_many(
            [
                {
                    "user_id": user_id,
                    "id": c["id"],
                    "name": c.get("name", ""),
                    "section": c.get("section"),
                    "room": c.get("room"),
                    "descriptionHeading": c.get("descriptionHeading"),
                    "courseState": c.get("courseState"),
                }
                for c in courses
            ]
        )

    for course in courses:
        course_id = course["id"]
        course_name = course.get("name", "")
        try:
            coursework_items = list_coursework(creds, course_id)
        except Exception:
            coursework_items = []

        for cw in coursework_items:
            coursework_id = cw["id"]
            title = cw.get("title", "(Sin título)")
            description = cw.get("description", "") or ""
            link = cw.get("alternateLink")
            due_dt: Optional[datetime] = coursework_due_datetime(cw)
            materials = cw.get("materials", [])

            # submission state
            submission_state = "NEW"
            try:
                subs = list_submissions(creds, course_id, coursework_id)
                if subs:
                    submission_state = subs[0].get("state", "NEW")
            except Exception:
                pass

            is_completed = submission_state in ("TURNED_IN", "RETURNED")

            existing = await db.assignments.find_one(
                {"user_id": user_id, "coursework_id": coursework_id}, {"_id": 0}
            )

            calendar_event_id = existing.get("calendar_event_id") if existing else None
            google_task_id = existing.get("google_task_id") if existing else None

            # COMPLETED ---> remove calendar event + complete/delete google task
            if is_completed:
                if calendar_event_id:
                    delete_calendar_event(creds, calendar_event_id)
                    stats["removed_events"] += 1
                    calendar_event_id = None
                if google_task_id and tasklist_id:
                    complete_task(creds, tasklist_id, google_task_id)
                if existing and existing.get("state") != "completed":
                    stats["completed"] += 1
            else:
                # PENDING ---> ensure calendar event exists
                if due_dt and not calendar_event_id:
                    start_iso = due_dt.isoformat()
                    end_iso = (due_dt + timedelta(minutes=30)).isoformat()
                    try:
                        ev = create_calendar_event(
                            creds,
                            summary=f"📚 {title}",
                            description=f"{course_name}\n\n{description}\n\n{link or ''}",
                            start_iso=start_iso,
                            end_iso=end_iso,
                        )
                        calendar_event_id = ev.get("id")
                        stats["new_events"] += 1
                    except Exception:
                        pass

                # Ensure Google Task exists
                if tasklist_id and not google_task_id:
                    try:
                        tk = create_task(
                            creds,
                            tasklist_id,
                            title=f"[{course_name}] {title}",
                            notes=description[:500],
                            due_iso=due_dt.isoformat() if due_dt else None,
                        )
                        google_task_id = tk.get("id")
                    except Exception:
                        pass

            doc = {
                "user_id": user_id,
                "id": existing["id"] if existing else str(uuid.uuid4()),
                "coursework_id": coursework_id,
                "course_id": course_id,
                "course_name": course_name,
                "title": title,
                "description": description,
                "due_at": due_dt.isoformat() if due_dt else None,
                "link": link,
                "state": "completed" if is_completed else "pending",
                "submission_state": submission_state,
                "materials": materials,
                "calendar_event_id": calendar_event_id,
                "google_task_id": google_task_id,
                "google_task_list_id": tasklist_id,
                "updated_at": _now_iso(),
            }

            await db.assignments.update_one(
                {"user_id": user_id, "coursework_id": coursework_id},
                {"$set": doc},
                upsert=True,
            )
            stats["assignments"] += 1

    await db.users.update_one({"id": user_id}, {"$set": {"last_sync_at": _now_iso()}})
    return stats
