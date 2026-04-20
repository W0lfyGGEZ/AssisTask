# AssisTask — PRD

## Problem Statement (original)
Web desktop app for students ("AssisTask"). Login with Google. Integrates
Google Calendar, Google Classroom, Google Drive, Google Tasks, plus AI.
Reads the user's Classroom courses and pending assignments, writes deadlines
into Google Calendar, shows a checklist. The app (not the user) marks tasks
as done when Classroom reports them submitted; completed tasks are removed
from Calendar. Daily in-app reminders of pending task count. AI reads
material (e.g. PDFs) and suggests how to complete each assignment. Multiple
screens. Dark, modern, coherent aesthetic.

## User choices (confirmed)
- Integration: Real Google APIs from day one (user provided own Client ID/Secret).
- AI model: GPT-5.2 via Emergent LLM Key.
- Reminders: Browser notifications only (email deferred).
- Design: "Surprise me" dark — Swiss/High-Contrast with Volt Green (#C0FF00) accent, Cabinet Grotesk + General Sans + JetBrains Mono.

## Personas
- University/high-school student juggling multiple classes in Google Classroom.

## Architecture
- Backend: FastAPI + Motor/MongoDB + google-auth-oauthlib + google-api-python-client + emergentintegrations (GPT-5.2) + pypdf.
- Frontend: React (CRA/craco) + Shadcn/UI + Tailwind + framer-motion + phosphor-icons + sonner.
- Auth flow: redirect-based OAuth → frontend `/auth/google` → backend `/api/auth/google/callback` → signed session token.

## Implemented (2026-02-20)
- Google OAuth login (all required scopes)
- Sync engine: pulls Classroom courses + coursework + submissions; writes
  Calendar events + Google Tasks; auto-completes/removes submitted items.
- Dashboard (stats, due-this-week, AI widget)
- Classes page (grid)
- Tasks page with Pending/Completed/All tabs + task detail
- Task detail with material list + AI suggestion (downloads Drive PDFs,
  extracts text, calls GPT-5.2)
- Calendar page (month grid, day details, read from Google Calendar)
- Settings (browser notifications toggle + interval)
- In-app reminder hook (toast + Notification API)

## Endpoints
See `/app/memory/test_credentials.md` for the full list.

## Backlog / Next
- P1: Email reminders (Resend/SendGrid)
- P1: Background scheduled sync (currently manual via button)
- P2: Pomodoro / focus timer inside task detail
- P2: Classroom announcements feed
- P2: Export semester overview PDF
- P3: Mobile responsive polish
