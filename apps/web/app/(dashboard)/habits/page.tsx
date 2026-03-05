"use client";

import { useEffect, useState } from "react";
import { DashboardNav } from "@/components/DashboardNav";
import { GlassCard } from "@/components/GlassCard";
import { AuthGate } from "@/components/AuthGate";
import { apiRequest, getToken } from "@/lib/api";

type Habit = {
  id: number;
  name: string;
  description: string;
  cadence: string;
  reminder_time: string;
  reminder_duration_minutes: number;
  streak: number;
};

export default function HabitsPage() {
  const [token, setToken] = useState("");
  const [habits, setHabits] = useState<Habit[]>([]);
  const [form, setForm] = useState({ name: "", description: "", reminder_time: "09:00", reminder_duration_minutes: 45 });
  const [error, setError] = useState("");

  async function load(activeToken: string) {
    const data = await apiRequest<Habit[]>("/api/habits", "GET", undefined, activeToken);
    setHabits(data);
  }

  useEffect(() => {
    const existing = getToken();
    if (existing) {
      setToken(existing);
      load(existing).catch((e) => setError(String(e)));
    }
  }, []);

  async function createHabit() {
    if (!token || !form.name.trim()) return;
    try {
      await apiRequest("/api/habits", "POST", { ...form, cadence: "daily" }, token);
      setForm({ name: "", description: "", reminder_time: "09:00", reminder_duration_minutes: 45 });
      await load(token);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create habit");
    }
  }

  async function checkIn(id: number) {
    if (!token) return;
    await apiRequest(`/api/habits/${id}/check-in`, "POST", { note: "Completed from web dashboard" }, token);
    await load(token);
  }

  async function syncCalendar(id: number) {
    if (!token) return;
    const result = await apiRequest<{ event: { html_link: string } }>(
      `/api/habits/${id}/sync-calendar`,
      "POST",
      { timezone: "Asia/Kolkata" },
      token
    );
    alert(`Calendar synced: ${result.event.html_link || "Event created"}`);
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
        <GlassCard title="Create Habit">
          <div className="grid" style={{ gap: 10 }}>
            <input placeholder="Habit name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <textarea placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <input type="time" value={form.reminder_time} onChange={(e) => setForm({ ...form, reminder_time: e.target.value })} />
            <input
              type="number"
              min={15}
              max={180}
              value={form.reminder_duration_minutes}
              onChange={(e) => setForm({ ...form, reminder_duration_minutes: Number(e.target.value) })}
              placeholder="Duration in minutes"
            />
            <button className="acid-button" onClick={createHabit}>Create</button>
          </div>
        </GlassCard>

        <GlassCard title="Habit Board">
          {habits.length === 0 ? <p style={{ color: "var(--muted)" }}>No habits yet.</p> : null}
          <div className="grid">
            {habits.map((habit) => (
              <article key={habit.id} className="glass" style={{ padding: 14 }}>
                <strong>{habit.name}</strong>
                <p style={{ color: "var(--muted)", margin: "6px 0" }}>{habit.description || "No description"}</p>
                <p style={{ marginTop: 0 }}>
                  Streak: {habit.streak} | Reminder: {habit.reminder_time} ({habit.reminder_duration_minutes}m)
                </p>
                <div style={{ display: "flex", gap: 8 }}>
                  <button className="acid-button" onClick={() => checkIn(habit.id)}>Check-in</button>
                  <button className="subtle-button" onClick={() => syncCalendar(habit.id)}>Sync Calendar</button>
                </div>
              </article>
            ))}
          </div>
        </GlassCard>
      </section>
    </main>
  );
}
