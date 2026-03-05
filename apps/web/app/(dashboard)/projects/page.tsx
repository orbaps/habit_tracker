"use client";

import { useEffect, useState } from "react";
import { DashboardNav } from "@/components/DashboardNav";
import { GlassCard } from "@/components/GlassCard";
import { AuthGate } from "@/components/AuthGate";
import { apiRequest, getToken } from "@/lib/api";

type Project = {
  id: number;
  title: string;
  summary: string;
  status: string;
  progress: number;
  due_date: string;
};

export default function ProjectsPage() {
  const [token, setToken] = useState("");
  const [projects, setProjects] = useState<Project[]>([]);
  const [form, setForm] = useState({ title: "", summary: "", due_date: "" });
  const [error, setError] = useState("");

  async function load(activeToken: string) {
    const data = await apiRequest<Project[]>("/api/projects", "GET", undefined, activeToken);
    setProjects(data);
  }

  useEffect(() => {
    const existing = getToken();
    if (existing) {
      setToken(existing);
      load(existing).catch((e) => setError(String(e)));
    }
  }, []);

  async function createProject() {
    if (!token || !form.title.trim()) return;
    await apiRequest("/api/projects", "POST", { ...form, status: "active", progress: 0 }, token);
    setForm({ title: "", summary: "", due_date: "" });
    await load(token);
  }

  async function updateProgress(project: Project, progress: number) {
    if (!token) return;
    await apiRequest(`/api/projects/${project.id}`, "PATCH", { progress }, token);
    setProjects((existing) => existing.map((p) => (p.id === project.id ? { ...p, progress } : p)));
  }

  if (!token) {
    return (
      <main style={{ paddingTop: 52 }}>
        <AuthGate onAuthenticated={(t) => { setToken(t); load(t).catch((e) => setError(String(e))); }} />
      </main>
    );
  }

  return (
    <main style={{ padding: "22px 0 60px" }}>
      <DashboardNav />
      {error ? <p style={{ color: "#ff8a8a" }}>{error}</p> : null}
      <section className="grid two">
        <GlassCard title="New Project Goal">
          <div className="grid" style={{ gap: 10 }}>
            <input placeholder="Project title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <textarea placeholder="Summary" value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} />
            <input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} />
            <button className="acid-button" onClick={createProject}>Create Goal</button>
          </div>
        </GlassCard>

        <GlassCard title="Project Tracker">
          {projects.length === 0 ? <p style={{ color: "var(--muted)" }}>No projects yet.</p> : null}
          <div className="grid">
            {projects.map((project) => (
              <article key={project.id} className="glass" style={{ padding: 14 }}>
                <strong>{project.title}</strong>
                <p style={{ margin: "6px 0", color: "var(--muted)" }}>{project.summary || "No summary"}</p>
                <p style={{ margin: "4px 0" }}>Progress: {project.progress}%</p>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={project.progress}
                  onChange={(e) => updateProgress(project, Number(e.target.value))}
                />
              </article>
            ))}
          </div>
        </GlassCard>
      </section>
    </main>
  );
}
