from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.deps import get_current_user
from app.models import HabitLog, Habit, Project, ActivityLog, User
from app.schemas import RecapResponse

router = APIRouter(prefix="/slack", tags=["slack"])


@router.get("/recap", response_model=RecapResponse)
def build_daily_recap(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    now = datetime.now(timezone.utc)
    day_start = datetime(now.year, now.month, now.day)

    habits_done = (
        db.query(func.count(HabitLog.id))
        .join(Habit, Habit.id == HabitLog.habit_id)
        .filter(Habit.user_id == user.id, HabitLog.completed_at >= day_start)
        .scalar()
    ) or 0

    active_projects = (
        db.query(Project)
        .filter(Project.user_id == user.id, Project.status == "active")
        .order_by(Project.progress.desc())
        .limit(3)
        .all()
    )

    domain_breakdown = (
        db.query(ActivityLog.domain, func.sum(ActivityLog.seconds).label("seconds"))
        .filter(ActivityLog.user_id == user.id, ActivityLog.occurred_at >= day_start)
        .group_by(ActivityLog.domain)
        .order_by(func.sum(ActivityLog.seconds).desc())
        .limit(3)
        .all()
    )

    top_domains = [{"domain": d, "minutes": int((s or 0) // 60)} for d, s in domain_breakdown]
    project_lines = [f"- {p.title}: {p.progress}%" for p in active_projects] or ["- No active projects"]

    top_domains_text = ", ".join([f"{row['domain']} ({row['minutes']}m)" for row in top_domains]) or "No activity logs"
    recap = (
        f"Daily standup recap for {user.full_name or user.email}\n"
        f"- Habits completed: {habits_done}\n"
        f"- Top focus domains: {top_domains_text}\n"
        f"- Project progress:\n{'\\n'.join(project_lines)}\n"
        "- Next focus: keep streaks, close your highest-impact milestone, and preserve focus blocks."
    )

    return RecapResponse(
        date=now.date().isoformat(),
        recap=recap,
        metrics={
            "habits_completed": int(habits_done),
            "top_domains": top_domains,
            "active_projects": len(active_projects),
        },
    )
