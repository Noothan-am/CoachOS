# CoachOS — Creator Client Management Platform

A full-stack **Next.js (React + TypeScript + Tailwind CSS + Recharts)** + **Node.js (Express + TypeScript + SQLite + JWT + Multer)** coaching platform built to replace spreadsheets and scattered DMs—designed for fitness creators and adaptable across career mentoring, study/exam tutoring, and 1:1 coaching niches.

## Core Features

- **Strict Role Separation & Authentication:**
  - **Coach Portal (`/coach/login` → `/coach` & `/coach/plans`):** JWT-authenticated coach workspace. Clients and unauthenticated visitors are strictly blocked.
  - **Client Portal (`/client/login` → `/client`):** Standalone authenticated portal for clients only. Coaches and unauthenticated visitors are strictly blocked.
  - **Coach Onboarding Gate:** Clients can only access `/client` once onboarded/approved by their coach. Coaches can onboard clients directly or approve/block applicants from `/storefront` or `/client/login` (**Request Onboarding**).
- **Per-Client Custom Plans:** Create reusable templates or private per-client plans with inline editing of sets, reps/duration, rest timers, video demo links, coaching cues, and custom days.
- **Daily Food & Calories Tracking:** Clients log daily meals, calories, and macros against coach targets; coaches review any date, adjust targets/guidance notes, and alter meals or leave inline tips in real time.
- **Progress, Weekly Check-Ins & Direct Messaging:** Automatic progress trend charts, weekly update reviews with voice/video reply tags, bounded office-hours messaging, and real photo/video/file attachments (`/uploads`).

## Tech Stack

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Recharts, Lucide React
- **Backend (`/backend`):** Node.js, Express, TypeScript, Zod, `bcryptjs`, `jsonwebtoken`, Multer, persistent SQLite (`node:sqlite`)

## Running Locally

### 1. Backend (`http://localhost:4000`)
```bash
cd backend
cp .env.example .env
npm install
npm run build
npm start
```

### 2. Frontend (`http://localhost:3000`)
```bash
npm install
npm run dev
```

Open **http://localhost:3000** to create your Coach account (`/coach/login`), onboard clients, and share `/client/login` or `/storefront`.
