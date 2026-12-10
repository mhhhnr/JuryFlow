# JuryFlow

From scattered submissions to confident decisions.
An intelligent operating system for competition evaluation.

> Status: Phase 1 (foundation). Layout, navigation and scoring logic are in place. Authentication, data and AI features are added in the next phases.

## Overview

JuryFlow is a judging and competition management platform for hackathons, innovation challenges and other multi-stage events. It has two main kinds of users:

- Organizers manage the competition, submissions, judging rounds, judge assignments and final results.
- Judges review only the projects assigned to them, score them against a rubric and record feedback.

Built for the AWS "Amplify Your Ideas" hackathon.

## Problem Statement

Organizers and judges work across spreadsheets, project pages, GitHub, demo videos and separate scoring forms. Decisions are hard to trace and hard to compare.

## Our Solution

One connected workspace where every submission, judge, evaluation, round and decision is organized, with evidence-linked reviews, AI briefings for judges and score disagreement alerts.

## Key Features (planned)

- Multi-stage competitions with their own rubrics, deadlines and assignments
- CSV import of submissions
- Judge assignments with conflict-of-interest and recusal handling
- Weighted scoring with drafts and revision history
- AI submission briefings that separate claims, evidence and unknowns
- Analytics: score distribution, disagreement alerts, rankings
- Audit log of important changes

## User Roles

Super Admin, Organizer, Judge.

## Technology Stack

Next.js, TypeScript, Tailwind CSS, Lucide icons, Zod, AWS Amplify (hosting, auth, data, storage), Amazon Bedrock (AI briefings).

## Project Structure

```
src/app/login            Login screen
src/app/organizer/...    Organizer workspace pages
src/app/judge/...        Judge workspace pages
src/components/layout    Sidebar, page shell, headers
src/lib/scoring.ts       Weighted score calculation
src/lib/permissions.ts   Role permissions (UI helper only)
src/types                Shared types
tests/                   Unit tests
```

## Installation

```
npm install
npm run dev
```

Open http://localhost:3000

## Tests

```
npm test
```

## Environment Variables

None yet. They are added with the backend in Phase 2.

## Deployment

Deployed on AWS Amplify. See docs/PHASE-1-SETUP.md for the exact commands.

## Security

Role checks in the UI are only for convenience. Access to data is enforced on the backend with Amplify authorization rules (Phase 2 and 3).

## Limitations

Early development. Screens other than the layout and dashboards are placeholders.

## Future Improvements

PDF reports, email notifications, automated GitHub analysis, expertise-based judge assignment.
