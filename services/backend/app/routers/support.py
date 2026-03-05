from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.deps import get_current_user
from app.models import User, DocumentChunk
from app.schemas import (
    SupportQuestionRequest,
    SupportAnswerResponse,
    Citation,
    SupportDocumentIngestRequest,
    SupportDocumentResponse,
)
from app.services.rag import retrieve_chunks, generate_answer, ingest_document, list_documents

router = APIRouter(prefix="/support", tags=["support"])


@router.post("/ask", response_model=SupportAnswerResponse)
def ask_support(payload: SupportQuestionRequest, db: Session = Depends(get_db)):
    chunks = retrieve_chunks(db, payload.question)
    if not chunks or (chunks and chunks[0].score < 0.05):
        return SupportAnswerResponse(
            answer="I could not find strong matching documentation. Please verify product docs are ingested.",
            citations=[],
        )

    answer = generate_answer(payload.question, chunks)
    citations = [
        Citation(
            source=chunk.source,
            section=chunk.section,
            excerpt=chunk.content[:200].strip(),
            score=round(chunk.score, 4),
        )
        for chunk in chunks
    ]

    return SupportAnswerResponse(answer=answer, citations=citations)


@router.post("/ingest", response_model=SupportDocumentResponse)
def ingest_support_document(
    payload: SupportDocumentIngestRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    if not payload.content.strip():
        raise HTTPException(status_code=400, detail="Document content cannot be empty")

    # Any authenticated workspace user can upload docs in this v1.
    _ = user
    doc = ingest_document(db, source=payload.source, title=payload.title or payload.source, content=payload.content)
    chunk_count = db.query(DocumentChunk).filter(DocumentChunk.document_id == doc.id).count()
    return SupportDocumentResponse(
        source=doc.source,
        title=doc.title,
        updated_at=doc.updated_at,
        chunk_count=chunk_count,
    )


@router.get("/documents", response_model=list[SupportDocumentResponse])
def get_support_documents(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    _ = user
    rows = list_documents(db)
    return [
        SupportDocumentResponse(
            source=doc.source,
            title=doc.title,
            updated_at=doc.updated_at,
            chunk_count=count,
        )
        for doc, count in rows
    ]
