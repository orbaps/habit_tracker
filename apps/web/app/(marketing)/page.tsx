import Link from 'next/link';

export default function MarketingPage() {
  return (
    <main style={{ padding: '42px 0 80px' }}>
      <header className="glass" style={{ padding: 18, marginBottom: 22, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <strong style={{ fontSize: 20, letterSpacing: -0.7 }}>FORGE HABIT OS</strong>
        <nav style={{ display: 'flex', gap: 12 }}>
          <Link className="subtle-button" href="/dashboard">Dashboard</Link>
          <Link className="acid-button" href="/dashboard">Open App</Link>
        </nav>
      </header>

      <section className="grid two" style={{ alignItems: 'center', marginBottom: 26 }}>
        <div>
          <p style={{ textTransform: 'uppercase', fontWeight: 800, letterSpacing: 2.4, color: 'var(--acid)', marginBottom: 6 }}>Founder Execution System</p>
          <h1 style={{ fontSize: 72, lineHeight: 0.92, margin: '8px 0 16px', fontFamily: 'Space Grotesk, sans-serif' }}>
            Habits and goals on autopilot.
          </h1>
          <p style={{ color: 'var(--muted)', lineHeight: 1.7, maxWidth: 560 }}>
            Premium cross-platform system for habit tracking, project delivery, Chrome time analytics, Slack daily recap, and AI support with citations.
            Everything syncs into one command center.
          </p>
          <div style={{ display: 'flex', gap: 12, marginTop: 18 }}>
            <Link className="acid-button" href="/dashboard">Launch SaaS</Link>
            <Link className="subtle-button" href="/dashboard/support">Try AI Support</Link>
          </div>
        </div>

        <div className="glass" style={{ padding: 24 }}>
          <h3 style={{ marginTop: 0 }}>Live Product Surface</h3>
          <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.8, color: 'var(--muted)' }}>
            <li>Firebase Google authentication + calendar habit reminders</li>
            <li>Project milestone dashboard and progress health</li>
            <li>Chrome side panel for highlights and page summaries</li>
            <li>Slack standup recap automation</li>
            <li>Customer support agent with source citations</li>
            <li>Mobile app build-ready for iOS and Android stores</li>
          </ul>
        </div>
      </section>
    </main>
  );
}
