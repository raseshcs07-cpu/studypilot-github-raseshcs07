# StudyPilot project guide

StudyPilot is a mobile-friendly study planner and classroom workspace. This guide describes the current source on the `codex/studypilot-completion` branch.

## Visual overview

![StudyPilot application and planner flow](studypilot-flowchart.png)

The [SVG version](studypilot-flowchart.svg) scales for printing. The [generator](generate-flowchart.py) can recreate both images with Python and Pillow.

## Pages and everyday flows

| Page | What happens |
| --- | --- |
| Sign in | Use email and password or Google, then enter the app. |
| Dashboard | See today's sessions, exam countdowns, progress and streaks. Mark sessions done or missed and request exam coaching. |
| Subjects | Add color-coded subjects and topics, set difficulty and priority, and track topic progress. |
| Exams | Record Mid and End exams, dates, syllabus and target marks. |
| Schedule | View study sessions and update their status. |
| AI Planner | Generate a 14-day plan, request explanations and ask study questions. |
| Assistant | Start or resume text conversations, pin threads and use live voice when available. |
| Classroom | Work with classroom assignments, attendance, shared resources and reservations. The interface includes teacher, student and school administration views. |
| Settings | Change daily study hours, preferred time and weekly off day. The navigation also offers light and dark themes. |
| How to use | Read in-app guidance and project credit. |

### First-login suggestions

An empty account can accept starter subjects and topics, add its own subjects, or dismiss the suggestions. The choice is stored in the account's onboarding metadata. An interrupted addition can be resumed without deliberately inserting the same named subjects and topics again. Existing accounts with subjects are treated as having started. This behavior has unit tests and still needs a live account check.

### Planning

1. The server reads the student's subjects, unfinished topics, upcoming exams, preferences and existing sessions.
2. The AI provides candidate sessions.
3. The planner checks the 14-day window, available time, weekly day off and topic order. It prioritizes harder subjects and revision before exams when capacity allows.
4. The server saves the new plan and replaces the relevant upcoming planned sessions. Completed work is retained. If required work cannot fit, generation reports an error.

### Assistant and classroom

The assistant loads conversation threads and messages from the database. Threads can be pinned and reopened. Text replies use the chat endpoint. Live voice uses the relay and browser microphone support.

Classroom screens provide attendance, assignments and submissions, shared notes and resources, and reservations for rooms, equipment, books and study slots. Teachers can review submissions and reservation requests. The existing interfaces also include account roles and teacher–student links. Live multi-account behavior has not been verified in this checkout.

## Source map

| Location | Purpose |
| --- | --- |
| `src/routes/` | File-based pages, sign-in and API routes |
| `src/routes/_authenticated/` | Dashboard, subjects, exams, schedule, planner, assistant, classroom, settings and help |
| `src/components/studypilot-assistant.tsx` | Conversation list, messages, pins and voice controls |
| `src/lib/plan-coverage.ts` | Plan placement and validation |
| `src/lib/ai.functions.ts` | Planning, explanations, coaching and study chat server functions |
| `src/lib/live-relay.server.ts` and `src/hooks/use-live-voice.ts` | Live voice relay and browser voice interaction |
| `src/routes/api/chat.ts` | Assistant chat endpoint |
| `src/lib/queries.ts` | Study data queries |
| `src/integrations/supabase/` | Database client integration and generated types |
| `drizzle/migrations/` and `supabase/migrations/` | Migration history present in the repository |
| `tests/` | Planner and onboarding unit tests |
| `docs/` | This guide, live column inventory and flowchart |

## Data map

The [live column inventory](LIVE-DATA-OVERVIEW.md) lists the 15 public tables observed in Lovable Cloud. No user records are included.

| Area | Tables |
| --- | --- |
| Study planning | `profiles`, `subjects`, `topics`, `exams`, `study_sessions` |
| Classroom | `user_roles`, `teacher_students`, `attendance_records`, `class_assignments`, `assignment_submissions`, `class_resources` |
| Reservations | `reservable_resources`, `resource_reservations` |
| Assistant | `chat_threads`, `chat_messages` |

The inventory records column names and types. It does not establish that every application flow or account permission has been verified.

## Run locally

Use Node.js 22.12 or newer and npm. The repository also includes a Bun lockfile.

```sh
npm install --no-package-lock
npm run dev
```

Open the local address printed by the development server. The project needs its Lovable Cloud connection settings and configured AI services for the corresponding live features. The repository's existing environment configuration contains the public connection variable names `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` and `VITE_SUPABASE_PROJECT_ID`. Server-side service configuration must be supplied by the hosting environment where required.

## Project checks

```sh
npm test
npx tsc --noEmit
npm run lint
npm run build
```

The unit tests cover planner constraints and onboarding choices. Lint excludes generated type files and currently reports React Fast Refresh warnings. A successful build does not establish that sign-in, AI, voice or classroom interactions work against the live services.

## Lovable and GitHub

- [GitHub feature branch](https://github.com/raseshcs07-cpu/studypilot-github-raseshcs07/tree/codex/studypilot-completion)
- [Lovable editor](https://lovable.dev/projects/b9615578-fa8a-4f47-8c44-2a403e3da15a)
- [Published app](https://studypilot-github-raseshcs07.lovable.app)

Review the feature branch and merge it into the branch connected to Lovable when ready. Check the synchronized project in Preview. Publishing is a separate action and has not been performed by this work.

## Verification status

The live table and column inventory was read through the signed-in Lovable editor. No live records or schema were changed during that inventory. Local tests, type checking, lint and the production build were run. Live multi-account classroom and reservation flows, Google sign-in, AI responses, and microphone streaming still need end-to-end checks. Role and database access enforcement have not been verified here.
