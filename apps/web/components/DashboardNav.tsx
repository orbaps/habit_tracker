"use client";

import Link from "next/link";
import { clearToken } from "@/lib/api";

export function DashboardNav() {
  return (
    <header className="glass" style={{ padding: 16, marginBottom: 16, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
      <div style={{ fontWeight: 800 }}>FORGE HABIT OS</div>
      <nav style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <Link className="subtle-button" href="/dashboard">Overview</Link>
        <Link className="subtle-button" href="/dashboard/habits">Habits</Link>
        <Link className="subtle-button" href="/dashboard/projects">Projects</Link>
        <Link className="subtle-button" href="/dashboard/team">Team Recap</Link>
        <Link className="subtle-button" href="/dashboard/support">AI Support</Link>
        <Link className="subtle-button" href="/dashboard/settings">Settings</Link>
        <button
          className="subtle-button"
          onClick={() => {
            clearToken();
            window.location.href = "/dashboard";
          }}
        >
          Logout
        </button>
      </nav>
    </header>
  );
}
