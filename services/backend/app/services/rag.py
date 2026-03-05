from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
import json
import math
from pathlib import Path
import re
import zipfile
from openai import OpenAI
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models import Document, DocumentChunk

WORD_PATTERN = re.compile(r"[a-zA-Z0-9]{2,}")


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


@dataclass
class RetrievedChunk:
    source: str
    section: str
    content: str
    score: float


def _client() -> OpenAI | None:
    if not settings.openai_api_key:
        return None
    return OpenAI(api_key=settings.openai_api_key)


def _extract_docx_text(path: Path) -> str:
    with zipfile.ZipFile(path, "r") as archive:
        xml = archive.read("word/document.xml").decode("utf-8", errors="ignore")
    text = re.sub(r"<[^>]+>", " ", xml)
    return re.sub(r"\s+", " ", text)


def _chunk_text(source: str, content: str, size: int = 1000, overlap: int = 150) -> list[tuple[str, str]]:
    cleaned = re.sub(r"\s+", " ", content).strip()
    chunks: list[tuple[str, str]] = []
    start = 0
    idx = 0
    while start < len(cleaned):
        end = min(start + size, len(cleaned))
        piece = cleaned[start:end]
        section = f"chunk-{idx + 1}"
        chunks.append((section, piece))
        if end == len(cleaned):
            break
        start = end - overlap
        idx += 1
    return chunks


def _embed_text(text: str) -> list[float]:
    client = _client()
    if not client:
        return []

    response = client.embeddings.create(model=settings.openai_embedding_model, input=text)
    return list(response.data[0].embedding)


def _cosine(a: list[float], b: list[float]) -> float:
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    mag_a = math.sqrt(sum(x * x for x in a))
    mag_b = math.sqrt(sum(y * y for y in b))
    if not mag_a or not mag_b:
        return 0.0
    return dot / (mag_a * mag_b)


def _keyword_score(query: str, content: str) -> float:
    query_tokens = set(token.lower() for token in WORD_PATTERN.findall(query))
    content_tokens = set(token.lower() for token in WORD_PATTERN.findall(content))
    if not query_tokens or not content_tokens:
        return 0.0
    return len(query_tokens.intersection(content_tokens)) / len(query_tokens)


def ingest_docs(db: Session, knowledge_dir: Path, extra_docs: list[Path] | None = None) -> None:
    docs_to_ingest: list[tuple[str, str]] = []

    if knowledge_dir.exists():
        for path in knowledge_dir.glob("*.md"):
            docs_to_ingest.append((path.name, path.read_text(encoding="utf-8")))

    for extra in extra_docs or []:
        if extra.exists() and extra.suffix.lower() == ".docx":
            docs_to_ingest.append((extra.name, _extract_docx_text(extra)))

    if not docs_to_ingest:
        return

    for source, content in docs_to_ingest:
        ingest_document(db, source=source, title=source, content=content)


def ingest_document(db: Session, source: str, title: str, content: str) -> Document:
    existing = db.query(Document).filter(Document.source == source).first()
    if not existing:
        existing = Document(source=source, title=title or source, content=content, updated_at=utc_now())
    else:
        existing.title = title or existing.title or source
        existing.content = content
        existing.updated_at = utc_now()
    db.add(existing)
    db.commit()
    db.refresh(existing)

    db.query(DocumentChunk).filter(DocumentChunk.document_id == existing.id).delete()
    db.commit()

    pieces = _chunk_text(source, content)
    for chunk_index, (section, piece) in enumerate(pieces):
        embedding = _embed_text(piece)
        db.add(
            DocumentChunk(
                document_id=existing.id,
                section=section,
                chunk_index=chunk_index,
                content=piece,
                embedding=json.dumps(embedding),
            )
        )
    db.commit()
    return existing


def list_documents(db: Session) -> list[tuple[Document, int]]:
    documents = db.query(Document).order_by(Document.updated_at.desc()).all()
    result: list[tuple[Document, int]] = []
    for doc in documents:
        count = db.query(DocumentChunk).filter(DocumentChunk.document_id == doc.id).count()
        result.append((doc, count))
    return result


def retrieve_chunks(db: Session, question: str, top_k: int | None = None) -> list[RetrievedChunk]:
    k = top_k or settings.rag_top_k
    rows = db.query(DocumentChunk, Document).join(Document, Document.id == DocumentChunk.document_id).all()
    if not rows:
        return []

    query_embedding = _embed_text(question)
    scored: list[RetrievedChunk] = []

    for chunk, document in rows:
        embedding = json.loads(chunk.embedding or "[]")
        score = _cosine(query_embedding, embedding) if query_embedding and embedding else _keyword_score(question, chunk.content)
        if score > 0:
            scored.append(
                RetrievedChunk(
                    source=document.source,
                    section=chunk.section,
                    content=chunk.content,
                    score=float(score),
                )
            )

    scored.sort(key=lambda c: c.score, reverse=True)
    return scored[:k]


def generate_answer(question: str, chunks: list[RetrievedChunk]) -> str:
    if not chunks:
        return "I could not find relevant product documentation for this question."

    context = "\n\n".join(
        [f"Source: {c.source} | Section: {c.section}\n{c.content[:700]}" for c in chunks]
    )

    client = _client()
    if not client:
        return (
            "Documentation-based answer: "
            + chunks[0].content[:280]
            + " Use the integrated dashboard to keep habits, projects, extension data, and daily recaps aligned."
        )

    response = client.chat.completions.create(
        model=settings.openai_chat_model,
        temperature=0.2,
        messages=[
            {
                "role": "system",
                "content": "You are a support agent. Answer only using provided context. Be concise and actionable.",
            },
            {
                "role": "user",
                "content": f"Question: {question}\n\nContext:\n{context}",
            },
        ],
    )
    return response.choices[0].message.content or "No answer generated."
