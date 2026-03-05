from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
import base64
import hashlib
import json
from urllib import parse, request

from cryptography.fernet import Fernet
from google.oauth2.credentials import Credentials
from google.auth.transport.requests import Request
from googleapiclient.discovery import build
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models import GoogleToken, Habit, User

GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token"
GOOGLE_AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth"
CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.events"


def _fernet() -> Fernet:
    digest = hashlib.sha256(settings.google_encryption_key.encode("utf-8")).digest()
    key = base64.urlsafe_b64encode(digest)
    return Fernet(key)


def encrypt_value(value: str) -> str:
    return _fernet().encrypt(value.encode("utf-8")).decode("utf-8")


def decrypt_value(value: str) -> str:
    return _fernet().decrypt(value.encode("utf-8")).decode("utf-8")


def build_google_auth_url(state: str) -> str:
    query = {
        "client_id": settings.google_client_id,
        "redirect_uri": settings.google_redirect_uri,
        "response_type": "code",
        "scope": f"openid email profile {CALENDAR_SCOPE}",
        "access_type": "offline",
        "prompt": "consent",
        "state": state,
    }
    return f"{GOOGLE_AUTH_ENDPOINT}?{parse.urlencode(query)}"


def exchange_code_for_tokens(code: str) -> dict:
    payload = parse.urlencode(
        {
            "code": code,
            "client_id": settings.google_client_id,
            "client_secret": settings.google_client_secret,
            "redirect_uri": settings.google_redirect_uri,
            "grant_type": "authorization_code",
        }
    ).encode("utf-8")

    req = request.Request(
        GOOGLE_TOKEN_ENDPOINT,
        data=payload,
        method="POST",
        headers={"Content-Type": "application/x-www-form-urlencoded"},
    )

    with request.urlopen(req) as response:
        data = json.loads(response.read().decode("utf-8"))

    return data


def upsert_google_token(db: Session, user: User, token_payload: dict) -> GoogleToken:
    access_token = token_payload.get("access_token", "")
    refresh_token = token_payload.get("refresh_token", "")
    expires_in = int(token_payload.get("expires_in", 3600))
    scope = token_payload.get("scope", CALENDAR_SCOPE)

    existing = db.query(GoogleToken).filter(GoogleToken.user_id == user.id).first()
    if not existing:
        existing = GoogleToken(
            user_id=user.id,
            encrypted_access_token=encrypt_value(access_token),
            encrypted_refresh_token=encrypt_value(refresh_token),
            token_expiry=datetime.now(timezone.utc) + timedelta(seconds=expires_in),
            scope=scope,
        )
    else:
        existing.encrypted_access_token = encrypt_value(access_token)
        if refresh_token:
            existing.encrypted_refresh_token = encrypt_value(refresh_token)
        existing.token_expiry = datetime.now(timezone.utc) + timedelta(seconds=expires_in)
        existing.scope = scope

    user.google_calendar_connected = True

    db.add(existing)
    db.add(user)
    db.commit()
    db.refresh(existing)
    return existing


def _build_credentials(token: GoogleToken) -> Credentials:
    credentials = Credentials(
        token=decrypt_value(token.encrypted_access_token),
        refresh_token=decrypt_value(token.encrypted_refresh_token),
        token_uri=GOOGLE_TOKEN_ENDPOINT,
        client_id=settings.google_client_id,
        client_secret=settings.google_client_secret,
        scopes=[CALENDAR_SCOPE],
    )
    if token.token_expiry:
        credentials.expiry = token.token_expiry
    return credentials


def _refresh_if_required(db: Session, token: GoogleToken, credentials: Credentials) -> Credentials:
    if credentials.expired and credentials.refresh_token:
        credentials.refresh(Request())
        token.encrypted_access_token = encrypt_value(credentials.token)
        if credentials.refresh_token:
            token.encrypted_refresh_token = encrypt_value(credentials.refresh_token)
        token.token_expiry = credentials.expiry
        db.add(token)
        db.commit()
    return credentials


def refresh_user_google_token(db: Session, user: User) -> bool:
    token = db.query(GoogleToken).filter(GoogleToken.user_id == user.id).first()
    if not token:
        return False
    credentials = _build_credentials(token)
    _refresh_if_required(db, token, credentials)
    return True


@dataclass
class CalendarSyncResult:
    event_id: str
    html_link: str


def upsert_habit_calendar_event(db: Session, user: User, habit: Habit, timezone_name: str) -> CalendarSyncResult:
    token = db.query(GoogleToken).filter(GoogleToken.user_id == user.id).first()
    if not token:
        raise RuntimeError("Google Calendar is not connected for this user")

    credentials = _build_credentials(token)
    credentials = _refresh_if_required(db, token, credentials)

    service = build("calendar", "v3", credentials=credentials, cache_discovery=False)

    hour, minute = [int(x) for x in habit.reminder_time.split(":")]
    now = datetime.now()
    start = now.replace(hour=hour, minute=minute, second=0, microsecond=0)
    if start < now:
        start = start + timedelta(days=1)
    end = start + timedelta(minutes=max(habit.reminder_duration_minutes, 15))

    event_body = {
        "summary": f"Habit: {habit.name}",
        "description": habit.description,
        "start": {"dateTime": start.isoformat(), "timeZone": timezone_name},
        "end": {"dateTime": end.isoformat(), "timeZone": timezone_name},
        "recurrence": ["RRULE:FREQ=DAILY" if habit.cadence == "daily" else "RRULE:FREQ=WEEKLY"],
    }

    if habit.calendar_event_id:
        event = (
            service.events()
            .update(calendarId="primary", eventId=habit.calendar_event_id, body=event_body)
            .execute()
        )
    else:
        event = service.events().insert(calendarId="primary", body=event_body).execute()

    habit.calendar_event_id = event.get("id", "")
    db.add(habit)
    db.commit()

    return CalendarSyncResult(event_id=event.get("id", ""), html_link=event.get("htmlLink", ""))
