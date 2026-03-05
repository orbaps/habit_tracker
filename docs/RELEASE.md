# Release Guide

## Web (Vercel)

1. Set project root to `apps/web`.
2. Configure environment variables from `apps/web/.env.local.example`.
3. Deploy and verify:
   - `/dashboard` login
   - habits/projects CRUD
   - support citations
   - settings Google callback

## Backend (Railway/Render)

1. Deploy `services/backend`.
2. Set env values from `.env.example`.
3. Run migrations:
   - `alembic upgrade head`
4. Confirm:
   - `/health`
   - `/api/auth/firebase`
   - `/api/support/ask`

## Slack Bot

1. Deploy `services/slack-bot` worker.
2. Set Slack + backend env values.
3. Verify:
   - Scheduled recap post at cron
   - `/forge-standup` slash command

## Chrome Extension

1. Build QA package from `apps/extension`.
2. Verify in test profile:
   - page summary
   - highlight save
   - side-panel sync
   - offline queue retry
3. Publish via Chrome Web Store dashboard.

## Mobile (Expo EAS)

Prerequisites:
- Apple developer account
- Google Play Console account

Build commands:

```bash
cd apps/mobile
npx eas build --platform ios --profile production
npx eas build --platform android --profile production
```

Submission:

```bash
npx eas submit --platform ios --profile production
npx eas submit --platform android --profile production
```

## App Store Checklist

- App icon + splash assets
- Privacy policy URL
- Terms URL
- Account deletion policy
- Calendar permission copy
- Support URL
- QA pass on login/reminders/sync

## Play Store Checklist

- Data safety form
- App content questionnaire
- OAuth verification details
- Internal test track validation
