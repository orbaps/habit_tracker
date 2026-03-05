from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.core.database import get_db
from app.deps import get_current_user
from app.models import ActivityLog, Highlight, User
from app.schemas import TimeLogRequest, HighlightCreate, SummarizeRequest
from app.services.summarizer import summarize_text

router = APIRouter(prefix="/activity", tags=["activity"])


@router.post("/time-log")
def create_time_log(payload: TimeLogRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    log = ActivityLog(
        user_id=user.id,
        domain=payload.domain,
        url=payload.url,
        title=payload.title,
        seconds=max(payload.seconds, 0),
        occurred_at=datetime.utcnow(),
    )
    db.add(log)
    db.commit()
    return {"ok": True}


@router.get("/summary")
def get_activity_summary(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    now = datetime.now(timezone.utc)
    day_start = datetime(now.year, now.month, now.day)

    logs = (
        db.query(ActivityLog.domain, func.sum(ActivityLog.seconds).label("total_seconds"))
        .filter(ActivityLog.user_id == user.id, ActivityLog.occurred_at >= day_start)
        .group_by(ActivityLog.domain)
        .order_by(func.sum(ActivityLog.seconds).desc())
        .limit(10)
        .all()
    )

    total_seconds = sum(int(row[1] or 0) for row in logs)
    return {
        "top_domains": [{"domain": row[0], "seconds": int(row[1] or 0)} for row in logs],
        "total_seconds": total_seconds,
        "productivity_score": min(100, int((total_seconds / 3600) * 15)),
    }


@router.post("/highlights")
def create_highlight(payload: HighlightCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    highlight = Highlight(
        user_id=user.id,
        url=payload.url,
        title=payload.title,
        selected_text=payload.selected_text,
        note=payload.note,
        created_at=datetime.utcnow(),
    )
    db.add(highlight)
    db.commit()
    return {"ok": True}


@router.get("/highlights")
def list_highlights(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    highlights = (
        db.query(Highlight)
        .filter(Highlight.user_id == user.id)
        .order_by(Highlight.created_at.desc())
        .limit(200)
        .all()
    )
    return [
        {
            "id": h.id,
            "url": h.url,
            "title": h.title,
            "selected_text": h.selected_text,
            "note": h.note,
            "created_at": h.created_at.isoformat(),
        }
        for h in highlights
    ]


@router.post("/summarize")
def summarize_page(payload: SummarizeRequest):
    summary = summarize_text(payload.text, max_sentences=payload.max_sentences)
    return {"summary": summary}
