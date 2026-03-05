# Forge Habit OS

Premium habit tracking and founder execution platform with:

- Mobile app (iOS + Android via Expo)
- Next.js SaaS web app + dashboards
- FastAPI backend (Firebase auth, habits, projects, support RAG, sync APIs)
- Slack daily recap bot
- Chrome extension (time tracking, page summaries, highlights)

## Quick start

1. Copy env files:
   - `services/backend/.env.example` -> `services/backend/.env`
   - `apps/web/.env.local.example` -> `apps/web/.env.local`
   - `services/slack-bot/.env.example` -> `services/slack-bot/.env`
2. Start backend:
   - `cd services/backend`
   - `python -m venv .venv`
   - `.venv\\Scripts\\activate`
   - `pip install -r requirements.txt`
   - `alembic upgrade head`
   - `uvicorn app.main:app --reload --port 8000`
3. Start web:
   - `npm install`
   - `npm run dev:web`
4. Start mobile:
   - `npm run dev:mobile`
5. Load extension:
   - Chrome -> Extensions -> Developer mode -> Load unpacked -> `apps/extension`
6. Start Slack bot:
   - `npm run dev:slack`

## Docs

- Setup: `docs/SETUP.md`
- Release + store publishing: `docs/RELEASE.md`
