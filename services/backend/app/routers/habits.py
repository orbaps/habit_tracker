from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.deps import get_current_user
from app.models import Habit, HabitLog, User
from app.schemas import HabitCreate, HabitResponse, HabitCheckInRequest, CalendarSyncRequest
from app.services.google_calendar import upsert_habit_calendar_event

router = APIRouter(prefix="/habits", tags=["habits"])


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _to_response(habit: Habit) -> HabitResponse:
    return HabitResponse(
        id=habit.id,
        name=habit.name,
        description=habit.description,
        cadence=habit.cadence,
        reminder_time=habit.reminder_time,
        reminder_duration_minutes=habit.reminder_duration_minutes,
        streak=habit.streak,
        calendar_event_id=habit.calendar_event_id,
        created_at=habit.created_at,
    )


@router.get("", response_model=list[HabitResponse])
def list_habits(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    habits = db.query(Habit).filter(Habit.user_id == user.id).order_by(Habit.created_at.desc()).all()
    return [_to_response(h) for h in habits]


@router.post("", response_model=HabitResponse)
def create_habit(payload: HabitCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    habit = Habit(
        user_id=user.id,
        name=payload.name,
        description=payload.description,
        cadence=payload.cadence,
        reminder_time=payload.reminder_time,
        reminder_duration_minutes=payload.reminder_duration_minutes,
        calendar_event_id="",
        streak=0,
        created_at=utc_now(),
    )
    db.add(habit)
    db.commit()
    db.refresh(habit)
    return _to_response(habit)


@router.post("/{habit_id}/check-in")
def check_in_habit(
    habit_id: int,
    payload: HabitCheckInRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    habit = db.query(Habit).filter(Habit.id == habit_id, Habit.user_id == user.id).first()
    if not habit:
        raise HTTPException(status_code=404, detail="Habit not found")

    habit.streak += 1
    db.add(HabitLog(habit_id=habit.id, note=payload.note, completed_at=utc_now()))
    db.add(habit)
    db.commit()

    return {"ok": True, "streak": habit.streak}


@router.post("/{habit_id}/sync-calendar")
def sync_habit_to_calendar(
    habit_id: int,
    payload: CalendarSyncRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    habit = db.query(Habit).filter(Habit.id == habit_id, Habit.user_id == user.id).first()
    if not habit:
        raise HTTPException(status_code=404, detail="Habit not found")

    try:
        result = upsert_habit_calendar_event(db, user, habit, payload.timezone)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Calendar sync failed: {exc}") from exc

    return {
        "ok": True,
        "event": {
            "id": result.event_id,
            "html_link": result.html_link,
            "habit_id": habit.id,
        },
    }


@router.delete("/{habit_id}")
def delete_habit(habit_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    habit = db.query(Habit).filter(Habit.id == habit_id, Habit.user_id == user.id).first()
    if not habit:
        raise HTTPException(status_code=404, detail="Habit not found")
    db.delete(habit)
    db.commit()
    return {"ok": True}
