"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { apiRequest, getToken } from "@/lib/api";

export default function GoogleCallbackPage() {
  const params = useSearchParams();
  const [status, setStatus] = useState("Completing Google Calendar connection...");

  useEffect(() => {
    const code = params.get("code");
    const token = getToken();
    if (!code || !token) {
      setStatus("Missing OAuth code or API token. Return to Settings and retry.");
      return;
    }

    apiRequest("/api/auth/google/exchange", "POST", { code }, token)
      .then(() => setStatus("Google Calendar connected. You can close this tab."))
      .catch((err) => setStatus(err instanceof Error ? err.message : "Failed to exchange OAuth code"));
  }, [params]);

  return (
    <main style={{ width: "min(900px, 92vw)", margin: "80px auto" }}>
      <section className="glass" style={{ padding: 28 }}>
        <h1 style={{ marginTop: 0 }}>Google Callback</h1>
        <p>{status}</p>
      </section>
    </main>
  );
}
