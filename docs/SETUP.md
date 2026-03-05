# Setup Guide

## 1. Prerequisites

- Node.js 22+
- Python 3.12+
- npm 10+
- Expo CLI (`npx expo` works without global install)
- Google Cloud project (OAuth)
- Firebase project (Auth)
- Slack app (bot + slash command)

## 2. Install dependencies

From repo root:

```bash
npm install
```

Backend:

```bash
cd services/backend
python -m venv .venv
.venv\\Scripts\\activate
pip install -r requirements.txt
```

## 3. Environment files

- `services/backend/.env` from `.env.example`
- `apps/web/.env.local` from `.env.local.example`
- `services/slack-bot/.env` from `.env.example`
- `apps/mobile/app.json` -> fill `expo.extra.*`

## 4. Firebase setup

1. Create Firebase project.
2. Enable Google sign-in in Firebase Auth.
3. Download service account JSON.
4. Set backend vars:
   - `FIREBASE_PROJECT_ID`
   - `FIREBASE_CREDENTIALS_PATH`

For local dev without Firebase credentials, keep:
- `ALLOW_INSECURE_DEV_AUTH=true`

## 5. Google Calendar OAuth setup

1. In Google Cloud Console, create OAuth web client.
2. Add redirect URI:
   - `http://localhost:3000/dashboard/settings/google-callback`
3. Set backend vars:
   - `GOOGLE_CLIENT_ID`
   - `GOOGLE_CLIENT_SECRET`
   - `GOOGLE_REDIRECT_URI`
   - `GOOGLE_ENCRYPTION_KEY`

## 6. OpenAI setup (RAG)

Set in backend `.env`:

- `OPENAI_API_KEY`
- `OPENAI_CHAT_MODEL` (default `gpt-4.1-mini`)
- `OPENAI_EMBEDDING_MODEL` (default `text-embedding-3-small`)

## 7. Slack setup

1. Create Slack app with Bot Token + Signing Secret.
2. Enable Socket Mode and App Token.
3. Add slash command `/forge-standup`.
4. Invite bot to recap channel.
5. Set `services/slack-bot/.env` values.

## 8. Run services

Backend:

```bash
cd services/backend
uvicorn app.main:app --reload --port 8000
```

Web:

```bash
npm run dev:web
```

Mobile:

```bash
npm run dev:mobile
```

Extension:

- Open Chrome `chrome://extensions`
- Enable developer mode
- Load unpacked -> `apps/extension`

Slack bot:

```bash
npm run dev:slack
```

## 9. Database migrations (Alembic)

```bash
cd services/backend
alembic upgrade head
```

Create new migration:

```bash
alembic revision -m "description"
```

## 10. Testing

Backend tests:

```bash
cd services/backend
pytest -q
```

## 11. Quick feature checks

1. Web login:
   - Open `/dashboard`
   - Sign in with Google (or dev token in local mode)
2. Google integration:
   - Open `/settings`
   - Connect Google Calendar
   - Refresh token once after connecting
3. Support ingestion:
   - Open `/support`
   - Ingest a short test document
   - Ask a question that references that document
4. Chrome extension:
   - Set API URL + token in popup
   - Browse pages for a few minutes
   - Confirm focus logs and highlights appear in side panel and dashboard
