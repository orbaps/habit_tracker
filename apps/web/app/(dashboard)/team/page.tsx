"use client";

import { useState } from "react";
import { DashboardNav } from "@/components/DashboardNav";
import { GlassCard } from "@/components/GlassCard";
import { AuthGate } from "@/components/AuthGate";
import { apiRequest, getToken } from "@/lib/api";

export default function TeamPage() {
  const [token, setToken] = useState(typeof window !== "undefined" ? getToken() : "");
  const [recap, setRecap] = useState("");
  const [loading, setLoading] = useState(false);

  async function generate() {
    setLoading(true);
    try {
      const data = await apiRequest<{ recap: string }>("/api/slack/recap", "GET", undefined, token);
      setRecap(data.recap);
    } finally {
      setLoading(false);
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
      <GlassCard title="Slack Daily Recap">
        <p style={{ color: "var(--muted)" }}>
          Generate the same summary that the Slack bot posts to your standup channel.
        </p>
        <button className="acid-button" onClick={generate} disabled={loading}>
          {loading ? "Generating..." : "Generate Recap"}
        </button>
        <pre style={{ whiteSpace: "pre-wrap", marginTop: 16 }}>{recap || "No recap generated yet."}</pre>
      </GlassCard>
    </main>
  );
}
