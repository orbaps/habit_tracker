from datetime import datetime
from pydantic import BaseModel, EmailStr, Field


class FirebaseAuthRequest(BaseModel):
    id_token: str


class GoogleExchangeRequest(BaseModel):
    code: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserResponse(BaseModel):
    id: int
    firebase_uid: str
    email: EmailStr
    full_name: str
    timezone: str
    google_calendar_connected: bool


class FirebaseAuthResponse(BaseModel):
    user: UserResponse
    api_token: str


class HabitCreate(BaseModel):
    name: str
    description: str = ""
    cadence: str = "daily"
    reminder_time: str = "09:00"
    reminder_duration_minutes: int = 45


class HabitResponse(HabitCreate):
    id: int
    streak: int
    calendar_event_id: str
    created_at: datetime


class HabitCheckInRequest(BaseModel):
    note: str = ""


class ProjectCreate(BaseModel):
    title: str
    summary: str = ""
    status: str = "active"
    progress: int = Field(default=0, ge=0, le=100)
    due_date: str = ""


class ProjectUpdate(BaseModel):
    title: str | None = None
    summary: str | None = None
    status: str | None = None
    progress: int | None = Field(default=None, ge=0, le=100)
    due_date: str | None = None


class ProjectResponse(ProjectCreate):
    id: int
    created_at: datetime


class TimeLogRequest(BaseModel):
    domain: str
    url: str = ""
    title: str = ""
    seconds: int = 0


class HighlightCreate(BaseModel):
    url: str
    title: str = ""
    selected_text: str
    note: str = ""


class SummarizeRequest(BaseModel):
    text: str
    max_sentences: int = 3


class SupportQuestionRequest(BaseModel):
    question: str


class SupportDocumentIngestRequest(BaseModel):
    source: str
    title: str = ""
    content: str


class SupportDocumentResponse(BaseModel):
    source: str
    title: str
    updated_at: datetime
    chunk_count: int


class Citation(BaseModel):
    source: str
    section: str
    excerpt: str
    score: float


class SupportAnswerResponse(BaseModel):
    answer: str
    citations: list[Citation]


class CalendarSyncRequest(BaseModel):
    timezone: str = "Asia/Kolkata"
    start_date: str | None = None


class RecapResponse(BaseModel):
    date: str
    recap: str
    metrics: dict
