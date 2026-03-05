"use client";

import { signInWithPopup } from "firebase/auth";
import { useState } from "react";
import { authenticateWithFirebaseIdToken, setToken } from "@/lib/api";
import { firebaseReady, getFirebaseAuth, googleProvider } from "@/lib/firebase";

type Props = {
  onAuthenticated: (token: string) => void;
};

export function AuthGate({ onAuthenticated }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function signInGoogle() {
    setBusy(true);
    setError("");
    try {
      if (!firebaseReady()) {
        throw new Error("Firebase is not configured. Fill web .env values first.");
      }

      const auth = getFirebaseAuth();
      const result = await signInWithPopup(auth, googleProvider);
      const idToken = await result.user.getIdToken();
      const response = await authenticateWithFirebaseIdToken(idToken);
      setToken(response.api_token);
      onAuthenticated(response.api_token);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to authenticate");
    } finally {
      setBusy(false);
    }
  }

  async function quickDevLogin() {
    setBusy(true);
    setError("");
    try {
      const devToken = "dev:demo-user:demo@forge.app:Demo Founder";
      const response = await authenticateWithFirebaseIdToken(devToken);
      setToken(response.api_token);
      onAuthenticated(response.api_token);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Dev login failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="glass" style={{ padding: 22, marginTop: 40 }}>
      <h2 style={{ marginTop: 0 }}>Sign in</h2>
      <p style={{ color: "var(--muted)" }}>
        Authenticate with Firebase Google Sign-In. Dev token login is available only when backend
        has `ALLOW_INSECURE_DEV_AUTH=true`.
      </p>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button className="acid-button" onClick={signInGoogle} disabled={busy}>
          {busy ? "Signing in..." : "Continue with Google"}
        </button>
        <button className="subtle-button" onClick={quickDevLogin} disabled={busy}>
          Use Dev Login
        </button>
      </div>
      {error ? <p style={{ color: "#ff8a8a" }}>{error}</p> : null}
    </section>
  );
}
