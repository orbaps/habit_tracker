from datetime import datetime, timezone
from urllib.parse import quote
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import create_access_token
from app.deps import get_current_user
from app.models import User
from app.schemas import (
    FirebaseAuthRequest,
    FirebaseAuthResponse,
    GoogleExchangeRequest,
    UserResponse,
)
from app.services.firebase_auth import verify_firebase_id_token
from app.services.google_calendar import (
    build_google_auth_url,
    upsert_google_token,
    exchange_code_for_tokens,
    refresh_user_google_token,
)

router = APIRouter(prefix="/auth", tags=["auth"])


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


@router.post("/firebase", response_model=FirebaseAuthResponse)
def firebase_auth(payload: FirebaseAuthRequest, db: Session = Depends(get_db)):
    try:
        identity = verify_firebase_id_token(payload.id_token)
    except Exception as exc:
        raise HTTPException(status_code=401, detail=f"Firebase verification failed: {exc}") from exc

    user = db.query(User).filter(User.firebase_uid == identity.uid).first()
    if not user:
        user = User(
            firebase_uid=identity.uid,
            email=identity.email,
            full_name=identity.name,
            timezone="Asia/Kolkata",
            google_calendar_connected=False,
            created_at=utc_now(),
            updated_at=utc_now(),
        )
    else:
        user.email = identity.email
        user.full_name = identity.name

    db.add(user)
    db.commit()
    db.refresh(user)

    api_token = create_access_token(str(user.id))
    return FirebaseAuthResponse(
        user=UserResponse(
            id=user.id,
            firebase_uid=user.firebase_uid,
            email=user.email,
            full_name=user.full_name,
            timezone=user.timezone,
            google_calendar_connected=user.google_calendar_connected,
        ),
        api_token=api_token,
    )


@router.get("/google/url")
def google_url(user: User = Depends(get_current_user)):
    if not user:
        raise HTTPException(status_code=401, detail="Unauthorized")

    state = quote(str(user.id))
    return {"url": build_google_auth_url(state)}


@router.post("/google/exchange")
def google_exchange(
    payload: GoogleExchangeRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    if not payload.code:
        raise HTTPException(status_code=400, detail="Missing authorization code")

    try:
        token_payload = exchange_code_for_tokens(payload.code)
        upsert_google_token(db, user, token_payload)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Google token exchange failed: {exc}") from exc

    return {"ok": True, "google_calendar_connected": True}


@router.post("/google/refresh")
def google_refresh_token(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    try:
        refreshed = refresh_user_google_token(db, user)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Google token refresh failed: {exc}") from exc

    if not refreshed:
        return {"ok": False, "google_calendar_connected": False}
    return {"ok": True, "google_calendar_connected": True}


@router.get("/me", response_model=UserResponse)
def me(user: User = Depends(get_current_user)):
    return UserResponse(
        id=user.id,
        firebase_uid=user.firebase_uid,
        email=user.email,
        full_name=user.full_name,
        timezone=user.timezone,
        google_calendar_connected=user.google_calendar_connected,
    )
