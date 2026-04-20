"""Pydantic models for AssisTask."""
from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field, ConfigDict


class UserPublic(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    email: str
    name: str
    picture: Optional[str] = None


class AuthCallbackRequest(BaseModel):
    code: str
    state: Optional[str] = None


class AuthResponse(BaseModel):
    session_token: str
    user: UserPublic


class Course(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    name: str
    section: Optional[str] = None
    descriptionHeading: Optional[str] = None
    room: Optional[str] = None
    courseState: Optional[str] = None


class Assignment(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str  # internal id
    coursework_id: str
    course_id: str
    course_name: str
    title: str
    description: Optional[str] = ""
    due_at: Optional[str] = None  # ISO string
    link: Optional[str] = None
    state: str = "pending"  # pending | completed
    submission_state: Optional[str] = None
    materials: List[dict] = Field(default_factory=list)
    calendar_event_id: Optional[str] = None
    google_task_id: Optional[str] = None
    google_task_list_id: Optional[str] = None
    updated_at: Optional[str] = None


class SuggestionRequest(BaseModel):
    assignment_id: str


class SuggestionResponse(BaseModel):
    assignment_id: str
    suggestion: str


class SyncResponse(BaseModel):
    courses: int
    assignments: int
    completed: int
    new_events: int
    removed_events: int
