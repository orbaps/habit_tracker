"use client";

import { useEffect, useMemo, useState } from "react";
import { DashboardNav } from "@/components/DashboardNav";
import { GlassCard } from "@/components/GlassCard";
import { AuthGate } from "@/components/AuthGate";
import { apiRequest, getToken } from "@/lib/api";

type Habit = { id: number; name: string; streak: number; reminder_time: string };
type Project = { id: number; title: string; progress: number; status: string };
type Summary = {
  top_domains: Array<{ domain: string; seconds: number }>;
  total_seconds: number;
  productivity_score: number;
};
type Recap = { recap: string; metrics: Record<string, unknown> };

export default function DashboardPage() {
  const [token, setTokenState] = useState("");
  const [habits, setHabits] = useState<Habit[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [summary, setSummary] = useState<Summary>({ top_domains: [], total_seconds: 0, productivity_score: 0 });
  const [recap, setRecap] = useState<Recap | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function loadDashboard(activeToken: string) {
    setLoading(true);
    setError("");
    try {
      const [habitData, projectData, summaryData, recapData] = await Promise.all([
        apiRequest<Habit[]>("/api/habits", "GET", undefined, activeToken),
        apiRequest<Project[]>("/api/projects", "GET", undefined, activeToken),
        apiRequest<Summary>("/api/activity/summary", "GET", undefined, activeToken),
        apiRequest<Recap>("/api/slack/recap", "GET", undefined, activeToken),
      ]);
      setHabits(habitData);
      setProjects(projectData);
      setSummary(summaryData);
      setRecap(recapData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Dashboard load failed");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const existing = getToken();
    if (existing) {
      setTokenState(existing);
      loadDashboard(existing).catch(console.error);
    }
  }, []);

  const focusHours = useMemo(() => (summary.total_seconds / 3600).toFixed(1), [summary.total_seconds]);

  if (!token) {
    return (
      <main style={{ paddingTop: 52 }}>
        <AuthGate
          onAuthenticated={(newToken) => {
            setTokenState(newToken);
            loadDashboard(newToken).catch(console.error);
          }}
        />
      </main>
    );
  }

  return (
    <main style={{ padding: "22px 0 70px" }}>
      <DashboardNav />

      {error ? <p style={{ color: "#ff8a8a" }}>{error}</p> : null}

      <section className="grid three" style={{ marginBottom: 16 }}>
        <GlassCard title="Habit Streaks">
          <strong style={{ fontSize: 28 }}>{habits.reduce((sum, h) => sum + h.streak, 0)}</strong>
          <p style={{ marginBottom: 0, color: "var(--muted)" }}>Total completions across habits</p>
        </GlassCard>
        <GlassCard title="Project Velocity">
          <strong style={{ fontSize: 28 }}>{projects.length}</strong>
          <p style={{ marginBottom: 0, color: "var(--muted)" }}>Active project boards</p>
        </GlassCard>
        <GlassCard title="Focus Quality">
          <strong style={{ fontSize: 28 }}>{summary.productivity_score}</strong>
          <p style={{ marginBottom: 0, color: "var(--muted)" }}>Productivity score from extension data</p>
        </GlassCard>
      </section>

      <section className="grid two" style={{ marginBottom: 16 }}>
        <GlassCard title="Top Domains">
          {summary.top_domains.length === 0 ? (
            <p style={{ color: "var(--muted)" }}>No extension logs yet.</p>
          ) : (
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {summary.top_domains.map((item) => (
                <li key={item.domain} style={{ marginBottom: 8 }}>
                  {item.domain} - {Math.round(item.seconds / 60)} minutes
                </li>
              ))}
            </ul>
          )}
          <p style={{ color: "var(--muted)", marginBottom: 0 }}>Focus time: {focusHours}h</p>
        </GlassCard>

        <GlassCard title="Slack Recap Preview">
          <pre style={{ margin: 0, whiteSpace: "pre-wrap", color: "var(--muted)", lineHeight: 1.6 }}>
            {recap?.recap || "No recap generated yet."}
          </pre>
        </GlassCard>
      </section>

      {loading ? <p>Refreshing dashboard...</p> : null}
    </main>
  );
}
