from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.database import Base, engine, SessionLocal
from app.routers import auth, habits, projects, activity, support, slack
from app.services.rag import ingest_docs


def create_app() -> FastAPI:
    app = FastAPI(title=settings.app_name)

    allow_origins = settings.cors_origins if settings.cors_origins else ["*"]

    app.add_middleware(
        CORSMiddleware,
        allow_origins=allow_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.on_event("startup")
    def on_startup() -> None:
        if settings.auto_create_tables:
            Base.metadata.create_all(bind=engine)

        knowledge_dir = settings.project_root / "docs" / "knowledge"
        extra_docs = [
            Path("c:/Users/orbap/Downloads/KRONOS_Integration_Guide_v1.0.docx"),
            Path("c:/Users/orbap/Downloads/FORGE_PRD_v1.0.docx"),
            Path("c:/Users/orbap/Downloads/FORGE_TRD_v1.0.docx"),
        ]

        db = SessionLocal()
        try:
            ingest_docs(db=db, knowledge_dir=knowledge_dir, extra_docs=extra_docs)
        finally:
            db.close()

    @app.get("/health")
    def health() -> dict:
        return {"status": "ok", "app": settings.app_name}

    app.include_router(auth.router, prefix="/api")
    app.include_router(habits.router, prefix="/api")
    app.include_router(projects.router, prefix="/api")
    app.include_router(activity.router, prefix="/api")
    app.include_router(support.router, prefix="/api")
    app.include_router(slack.router, prefix="/api")

    return app


app = create_app()
