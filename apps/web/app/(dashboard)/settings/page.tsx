"use client";

import { useEffect, useState } from "react";
import { DashboardNav } from "@/components/DashboardNav";
import { GlassCard } from "@/components/GlassCard";
import { AuthGate } from "@/components/AuthGate";
import { apiRequest, getToken, getApiBaseUrl } from "@/lib/api";

export default function SettingsPage() {
  const [token, setToken] = useState(typeof window !== "undefined" ? getToken() : "");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) return;
    apiRequest<{ google_calendar_connected: boolean }>("/api/auth/me", "GET", undefined, token)
      .then((me) => setStatus(me.google_calendar_connected ? "Google Calendar connected" : "Google Calendar not connected"))
      .catch((err) => setStatus(err instanceof Error ? err.message : "Failed to load settings"));
  }, [token]);

  async function connectGoogleCalendar() {
    const data = await apiRequest<{ url: string }>("/api/auth/google/url", "GET", undefined, token);
    window.location.href = data.url;
  }

  async function refreshGoogleToken() {
    setBusy(true);
    try {
      const result = await apiRequest<{ ok: boolean; google_calendar_connected: boolean }>(
        "/api/auth/google/refresh",
        "POST",
        {},
        token
      );
      setStatus(
        result.google_calendar_connected
          ? "Google token refreshed successfully"
          : "Google Calendar is not connected yet"
      );
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to refresh Google token");
    } finally {
      setBusy(false);
    }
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
        <GlassCard title="Account Integrations">
          <p style={{ color: "var(--muted)" }}>{status || "Loading..."}</p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button className="acid-button" onClick={connectGoogleCalendar}>Connect Google Calendar</button>
            <button className="subtle-button" onClick={refreshGoogleToken} disabled={busy}>
              {busy ? "Refreshing..." : "Refresh Google Token"}
            </button>
          </div>
          <p style={{ color: "var(--muted)" }}>
            Callback path expected: {getApiBaseUrl().replace("8000", "3000")}/dashboard/settings/google-callback
          </p>
        </GlassCard>
      </section>
    </main>
  );
}
