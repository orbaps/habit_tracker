# Integration Guide

## Google Authentication

Use OAuth 2.0 authorization code flow:

- Redirect users to Google's auth screen with `calendar.events` scope.
- Exchange code for access/refresh tokens on backend.
- Encrypt and store tokens per user.

## Google Calendar reminders

Habit reminders are represented as calendar events with:

- title: `Habit: {habit_name}`
- start/end datetime in user timezone
- optional recurrence rule for daily or weekly schedule

## Slack bot behavior

- Collect completed habits, project updates, and extension time logs.
- Generate short standup recap with:
  - Wins
  - Risks
  - Focus for next day

## AI support agent behavior

- Ingest markdown/doc text chunks.
- Retrieve top-matching chunks by lexical similarity.
- Return answer plus citation list with source and excerpt.
