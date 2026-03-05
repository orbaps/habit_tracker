"use client";

import { useEffect, useState } from "react";
import { DashboardNav } from "@/components/DashboardNav";
import { GlassCard } from "@/components/GlassCard";
import { AuthGate } from "@/components/AuthGate";
import { apiRequest, getToken } from "@/lib/api";

type Citation = { source: string; excerpt: string; section: string; score: number };

type SupportResponse = {
  answer: string;
  citations: Citation[];
};

type SupportDoc = {
  source: string;
  title: string;
  updated_at: string;
  chunk_count: number;
};

export default function SupportPage() {
  const [token, setToken] = useState(typeof window !== "undefined" ? getToken() : "");
  const [question, setQuestion] = useState("How does the Slack daily recap use habit and project data?");
  const [response, setResponse] = useState<SupportResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [docs, setDocs] = useState<SupportDoc[]>([]);
  const [docForm, setDocForm] = useState({
    source: "manual-note.md",
    title: "Manual Note",
    content: "",
  });

  async function loadDocs() {
    if (!token) return;
    const data = await apiRequest<SupportDoc[]>("/api/support/documents", "GET", undefined, token);
    setDocs(data);
  }

  useEffect(() => {
    loadDocs().catch(() => undefined);
  }, [token]);

  async function ask() {
    setLoading(true);
    try {
      const data = await apiRequest<SupportResponse>("/api/support/ask", "POST", { question }, token || undefined);
      setResponse(data);
    } finally {
      setLoading(false);
    }
  }

  async function ingestDoc() {
    if (!token || !docForm.content.trim()) return;
    await apiRequest("/api/support/ingest", "POST", docForm, token);
    setDocForm((prev) => ({ ...prev, content: "" }));
    await loadDocs();
  }

  if (!token) {
    return (
      <main style={{ paddingTop: 52 }}>
        <AuthGate onAuthenticated={(t) => setToken(t)} />
      </main>
    );
  }

  return (
    <main style={{ padding: "22px 0 60px" }}>
      <DashboardNav />
      <section className="grid two">
        <GlassCard title="AI Support Agent">
          <p style={{ color: "var(--muted)" }}>Ask product support questions and get doc citations.</p>
          <textarea rows={7} value={question} onChange={(e) => setQuestion(e.target.value)} />
          <div style={{ marginTop: 10 }}>
            <button className="acid-button" onClick={ask} disabled={loading}>
              {loading ? "Thinking..." : "Ask"}
            </button>
          </div>
        </GlassCard>

        <GlassCard title="Answer + Citations">
          {response ? (
            <>
              <p style={{ lineHeight: 1.7 }}>{response.answer}</p>
              <h4 style={{ marginBottom: 8 }}>Citations</h4>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {response.citations.map((item, idx) => (
                  <li key={`${item.source}-${idx}`} style={{ marginBottom: 8 }}>
                    <strong>{item.source} [{item.section}] ({item.score}):</strong> {item.excerpt}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p style={{ color: "var(--muted)" }}>No answer yet.</p>
          )}
        </GlassCard>
      </section>

      <section style={{ marginTop: 16 }}>
        <GlassCard title="Knowledge Base Ingestion">
          <p style={{ color: "var(--muted)" }}>
            Add support notes or docs directly. These are indexed and cited by the agent.
          </p>
          <div className="grid two">
            <input
              placeholder="source (e.g. faq.md)"
              value={docForm.source}
              onChange={(e) => setDocForm({ ...docForm, source: e.target.value })}
            />
            <input
              placeholder="title"
              value={docForm.title}
              onChange={(e) => setDocForm({ ...docForm, title: e.target.value })}
            />
          </div>
          <textarea
            rows={5}
            placeholder="Document content"
            value={docForm.content}
            onChange={(e) => setDocForm({ ...docForm, content: e.target.value })}
          />
          <div style={{ marginTop: 10 }}>
            <button className="acid-button" onClick={ingestDoc}>Ingest Document</button>
          </div>

          <h4 style={{ marginBottom: 8 }}>Indexed Documents</h4>
          {docs.length === 0 ? (
            <p style={{ color: "var(--muted)" }}>No indexed documents found.</p>
          ) : (
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {docs.map((doc) => (
                <li key={doc.source} style={{ marginBottom: 6 }}>
                  <strong>{doc.source}</strong> ({doc.chunk_count} chunks) - {doc.title}
                </li>
              ))}
            </ul>
          )}
        </GlassCard>
      </section>
    </main>
  );
}
