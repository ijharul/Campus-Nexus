# Campus Nexus — Institutional Alumni & Student Networking Platform

[![Live Demo](https://img.shields.io/badge/Live_Demo-campus--nexus--ten.vercel.app-141311?style=flat-square&logo=vercel&logoColor=white)](https://campus-nexus-ten.vercel.app)
[![Version](https://img.shields.io/badge/Release-v2.0-D94826?style=flat-square)](https://github.com/ijharul/Campus-Nexus)
[![Stack](https://img.shields.io/badge/Stack-MERN_%7C_Socket.io_%7C_OpenAI_%7C_Razorpay-1F6B64?style=flat-square)](https://github.com/ijharul/Campus-Nexus)
[![License: MIT](https://img.shields.io/badge/License-MIT-2E6F43?style=flat-square)](LICENSE)

A multi-tenant, full-stack institutional platform connecting **Students**, **Alumni**, **College Admins**, and **Super Admins** for verified mentorship, campus placement drives, structured job referrals, AI-assisted career planning, real-time messaging, notices, and alumni fundraising campaigns.

Built with a warm editorial **Light & Dark UI** (`Newsreader`, `Plus Jakarta Sans`, `Inter`), multi-tenant institutional isolation, role-segregated AI tools, and defense-in-depth security verified by an automated 22-test integration & security suite.

**Live Application:** [campus-nexus-ten.vercel.app](https://campus-nexus-ten.vercel.app)

<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/auth-login-light.png" alt="Campus Nexus Login — Warm Editorial Light Theme" />
      <p align="center"><em>Full-bleed Campus Login (Light Theme) — Live Site</em></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/student-dashboard-dark.png" alt="Campus Nexus Student Dashboard — Warm Obsidian Dark Theme" />
      <p align="center"><em>Student Dashboard (Warm Obsidian Dark Theme)</em></p>
    </td>
  </tr>
</table>

---

## Table of Contents

- [Core Capabilities by Role](#core-capabilities-by-role)
- [Screenshots](#screenshots)
- [Architecture & Tech Stack](#architecture--tech-stack)
- [Security & Hardening (v2.0)](#security--hardening-v20)
- [API & Real-Time Overview](#api--real-time-overview)
- [Project Structure](#project-structure)
- [Local Setup & Configuration](#local-setup--configuration)
- [Testing, Linting & Deployment](#testing-linting--deployment)
- [License & Author](#license--author)

---

## Core Capabilities by Role

### Student Portal (`student`)
- **Personalized Dashboard:** Live career token balance, profile completion tracker, active mentorship/referral/chat KPIs, quick actions, and Career Assistant shortcuts.
- **Opportunity Hub:** Browse institutional placement drives, filter by open/applied status, skills, or role, enforce minimum CGPA eligibility, apply in one click, and track application stages (`applied`, `shortlisted`, `selected`, `rejected`).
- **AI Career Assistant (`/ai` — Student-Only):** OpenAI-powered career toolkit (`1 token / analysis`, up to `5 analyses / day`) offering **Resume Review** (paste text or drag-and-drop PDF up to 5 MB), **Career Roadmap**, and **Skill Gap Analysis**.
- **Career Goal Planner:** 3-column Kanban workflow (`To Do`, `In Progress`, `Completed`) with circular SVG completion ring, target deadlines, and alumni **Mentor Notes**.
- **Mentorship & 5-Stage Referral Tracker:** Discover recommended alumni mentors, send mentorship requests, submit referral requests with PDF resumes, and follow a visual 5-stage lifecycle (`Pending → Accepted → Referred → Interview → Selected`).
- **Real-Time Messaging & Community:** Split-pane Socket.io chat with group channels (`Global Community`, `Campus General`, `Student Lounge`) and 1-to-1 direct messaging, media/PDF attachments, Member Directory, Notice Board, 7-day Weekly Activity analytics, Community Leaderboard, and one-time **Student Credit Passes** via Razorpay (`Starter` free 50 credits, `Monthly Pass` ₹199 / +300 credits, `Yearly Pass` ₹1,499 / +1,500 credits).

### Alumni Portal (`alumni`)
- **Impact Dashboard:** Tracks `Students Helped`, `Referrals Completed`, `Placements Secured`, and `Total Donated`, alongside earned recognition badges (`Verified Alumni`, `Top Mentor`, `Referral Expert`, `Community Leader`), pending mentorship requests, active fundraising spotlights, and skill-matched suggested students.
- **AI Career Switcher (`/career-switcher` — Alumni-Only):** Dedicated transition planner (`2 tokens / analysis`) outputting difficulty rating, estimated timeline, transferable bridge skills, step-by-step transition roadmap, and industry insights.
- **Mentorship & Referral Workflows:** Accept, decline, or complete mentorship requests, direct-message mentees, and advance student referrals through every lifecycle stage to earn contribution points and leaderboard badges.
- **Alumni Giving & Campaigns:** Support institutional fundraising drives through server-verified Razorpay Checkout (`1 contribution point / ₹100`) and track personal donation receipts.
- **Campus Publishing:** Publish **Events**, **Webinars**, **Job Alerts**, **Opportunities**, and **Announcements** on the campus Notice Board, and collaborate inside the `Alumni Circle` channel.

### College Admin Portal (`collegeAdmin`)
- **Institution Overview:** Live campus KPIs, interactive Recharts **Campus Activity Breakdown**, pending verification summary, and latest alumni contributions — strictly isolated to the admin's `collegeId`.
- **Identity Verification Queue:** Review pending student and alumni verification requests and approve or reject with optional admin notes (awards `+25` points and verified badge once per member).
- **Placement Drive Management:** Create recruitment drives with minimum CGPA, target branches, required skills, and deadlines; update individual applicant statuses (`Shortlist`, `Select`, `Reject`) and export formula-injection-safe CSV rosters.
- **Giving Campaigns & Donation Audits:** Launch fundraising campaigns with live progress bars, inspect expandable per-campaign contribution ledgers, and filter campus-wide donations.
- **Member Governance & Moderation:** Filter and search students/alumni, suspend or restore accounts, review community reports (`Resolve`, `Block & Resolve`, `Dismiss`), and post official campus notices.

### Super Admin Portal (`superAdmin`)
- **Platform Overview:** Network-wide user counts, weekly signups, partner institution totals, **6-Month Revenue Trend** (subscriptions + alumni donations), and role distribution breakdown.
- **Partner Institutions & Admin Assignment:** Register, edit, or delete institutions, inspect institution stats, and create or replace `collegeAdmin` accounts.
- **Institutional Onboarding Queue:** Review `+ Add new college` requests submitted during user signup, atomically approve new colleges (linking requesters and dispatching email notifications), or reject with notes.
- **Revenue & User Governance:** Analyze **Donations by Institution** charts, inspect subscription tier breakdowns, and manage accounts across all partner campuses.

### Shareable Public Portfolios (`/u/:username`)
- Every Student and Alumni can claim a custom handle (`/u/username`) and toggle public visibility (`isPublic`) to share a verified portfolio featuring their bio, skills, work experience timeline, projects, PDF resume, social links, mentorship stats, and student testimonials.

---

## Screenshots

> Authentication screenshots below are captured directly from the live production deployment ([campus-nexus-ten.vercel.app](https://campus-nexus-ten.vercel.app)); authenticated portal dashboards are captured from an isolated local demo instance populated with realistic sample campus data.

### Authentication (Live Site — Light & Dark Themes)

<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/auth-login-light.png" alt="Campus Nexus Login — Light Mode" />
      <p align="center"><strong>Login (Light Mode)</strong></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/auth-login-dark.png" alt="Campus Nexus Login — Dark Mode" />
      <p align="center"><strong>Login (Dark Mode)</strong></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/auth-signup-light.png" alt="Campus Nexus Student Signup — Light Mode" />
      <p align="center"><strong>Student Registration (Light Mode)</strong></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/auth-signup-dark.png" alt="Campus Nexus Alumni Signup — Dark Mode" />
      <p align="center"><strong>Alumni Registration (Dark Mode)</strong></p>
    </td>
  </tr>
</table>

<details open>
<summary><strong>Student Portal (12 Screenshots)</strong></summary>
<br />

<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/student-dashboard-light.png" alt="Student Dashboard — Light Mode" />
      <p align="center"><strong>Student Dashboard (Light Mode)</strong></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/student-dashboard-dark.png" alt="Student Dashboard — Dark Mode" />
      <p align="center"><strong>Student Dashboard (Dark Mode)</strong></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/student-opportunity-hub.png" alt="Opportunity Hub — Campus Placement Drives" />
      <p align="center"><strong>Opportunity Hub (Placement Drives)</strong></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/student-career-assistant.png" alt="AI Career Assistant — Resume Review, Roadmap & Skill Gap" />
      <p align="center"><strong>AI Career Assistant (OpenAI Powered)</strong></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/student-goal-planner.png" alt="Career Goal Planner — Kanban Board" />
      <p align="center"><strong>Career Goal Planner (Kanban + Mentor Notes)</strong></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/student-referrals.png" alt="Referral Requests — 5-Stage Lifecycle Stepper" />
      <p align="center"><strong>Referral Tracker (5-Stage Lifecycle)</strong></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/student-chat.png" alt="Real-Time Messages — Channels & Direct Chat" />
      <p align="center"><strong>Real-Time Messaging (Socket.io)</strong></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/student-directory.png" alt="Member Directory — Institutional & Global Network" />
      <p align="center"><strong>Member Directory (Verified Alumni & Peers)</strong></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/student-leaderboard.png" alt="Community Leaderboard" />
      <p align="center"><strong>Community Leaderboard & Rankings</strong></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/student-notices.png" alt="Campus Notice Board" />
      <p align="center"><strong>Notice Board (Events, Webinars, Jobs & Grants)</strong></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/student-weekly-activity.png" alt="Weekly Activity Analytics" />
      <p align="center"><strong>Weekly Activity (7-Day Trend & Mix)</strong></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/student-pricing.png" alt="Student Credit Passes — Razorpay Checkout" />
      <p align="center"><strong>Student Credit Passes (One-Time Razorpay)</strong></p>
    </td>
  </tr>
</table>
</details>

<details>
<summary><strong>Alumni Portal &amp; Public Portfolio (5 Screenshots)</strong></summary>
<br />

<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/alumni-dashboard.png" alt="Alumni Dashboard" />
      <p align="center"><strong>Alumni Dashboard &amp; Impact Metrics</strong></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/alumni-career-switcher.png" alt="Alumni Career Switcher" />
      <p align="center"><strong>AI Career Switcher (Alumni-Only)</strong></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/alumni-donations.png" alt="Alumni Giving and Campaigns" />
      <p align="center"><strong>Alumni Giving &amp; Fundraising Campaigns</strong></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/alumni-mentorship.png" alt="Alumni Mentorship Inbox" />
      <p align="center"><strong>Mentorship Inbox (Mentor View)</strong></p>
    </td>
  </tr>
  <tr>
    <td colspan="2" align="center">
      <img src="docs/screenshots/public-portfolio.png" alt="Shareable Public Portfolio Page" width="75%" />
      <p align="center"><strong>Shareable Public Portfolio (<code>/u/:username</code>)</strong></p>
    </td>
  </tr>
</table>
</details>

<details>
<summary><strong>College Admin Portal (5 Screenshots)</strong></summary>
<br />

<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/college-admin-overview.png" alt="College Admin Institution Overview" />
      <p align="center"><strong>Institution Overview &amp; Activity Chart</strong></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/college-admin-verifications.png" alt="College Admin Verification Queue" />
      <p align="center"><strong>Identity Verification Queue</strong></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/college-admin-drives.png" alt="College Admin Placement Drives" />
      <p align="center"><strong>Placement Drives Management</strong></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/college-admin-campaigns.png" alt="College Admin Giving Campaigns" />
      <p align="center"><strong>Giving Campaigns &amp; Contribution Ledger</strong></p>
    </td>
  </tr>
  <tr>
    <td colspan="2" align="center">
      <img src="docs/screenshots/college-admin-members.png" alt="College Admin Member Directory" width="75%" />
      <p align="center"><strong>Institutional Member Directory &amp; Controls</strong></p>
    </td>
  </tr>
</table>
</details>

<details>
<summary><strong>Super Admin Portal (3 Screenshots)</strong></summary>
<br />

<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/super-admin-overview.png" alt="Super Admin Platform Overview" />
      <p align="center"><strong>Platform Overview &amp; 6-Month Revenue Trend</strong></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/super-admin-revenue.png" alt="Super Admin Revenue and Contributions" />
      <p align="center"><strong>Revenue &amp; Donations by Institution</strong></p>
    </td>
  </tr>
  <tr>
    <td colspan="2" align="center">
      <img src="docs/screenshots/super-admin-requests.png" alt="Super Admin Onboarding Requests" width="75%" />
      <p align="center"><strong>Institutional Onboarding Requests</strong></p>
    </td>
  </tr>
</table>
</details>

---

## Architecture & Tech Stack

```mermaid
flowchart LR
    Client["React 18 + Vite SPA<br/>Tailwind CSS · Recharts · Socket.io Client"]
    API["Express.js REST API<br/>JWT RBAC · Helmet · Rate Limiting"]
    WS["Socket.io Server<br/>JWT Auth · Multi-Tab Presence · Rooms"]
    DB[("MongoDB + Mongoose<br/>16 Collections · TTL Indexes")]
    OpenAI["OpenAI API<br/>gpt-4o-mini + fallback"]
    Razorpay["Razorpay<br/>HMAC-SHA256 Verified"]
    Cloud["Cloudinary + Gmail SMTP<br/>Media Streams · Transactional Mail"]

    Client -->|HTTPS / Bearer JWT| API
    Client <-->|WebSocket / JWT| WS
    API --> DB
    WS --> DB
    API --> OpenAI
    API --> Razorpay
    API --> Cloud
```

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite 5, React Router v6 (26 lazy-loaded pages), Tailwind CSS 3 (warm editorial Light/Dark theme), Lucide React, Recharts 3, React Hot Toast, Axios |
| **Backend** | Node.js (native ESM), Express 4, Mongoose 8, Socket.io 4, Compression |
| **Security** | JWT (`Authorization: Bearer`), `bcryptjs` (12 rounds), Helmet 9, `express-rate-limit` 8, custom NoSQL/prototype-pollution sanitizer, Multer magic-byte verification |
| **Database** | MongoDB (16 Mongoose models, compound indexes, 90-day Notification TTL & 180-day ActivityLog TTL) |
| **Integrations** | OpenAI SDK (`gpt-4o-mini` with `gpt-3.5-turbo` fallback), `pdf-parse`, Razorpay Checkout & HMAC verification, Cloudinary (avatars, resumes, chat media), Nodemailer (Gmail SMTP) |
| **Testing** | Node.js built-in test runner (`node --test`), Supertest 7, `mongodb-memory-server` 12 |
| **Deployment** | Vercel (Frontend SPA + security headers via `client/vercel.json`), Render (Backend Web Service via `render.yaml`) |

---

## Security & Hardening (v2.0)

Campus Nexus v2.0 is built around strict multi-tenant and application-layer security guarantees:

- **Zero Embedded Credentials & Password Policy:** No default/demo credentials exist in client or server code. Passwords are strictly masked (no reveal toggles), validated for 8–128 characters with mixed case, digits, symbols, and checked against weak/compromised password blocklists.
- **Brute-Force & Enumeration Protection:** 5 failed login attempts trigger a 15-minute `423 Locked` cooldown; missing emails undergo constant-time dummy-hash verification; `/api/auth/forgotpassword` returns uniform responses; reset tokens are 256-bit SHA-256 hashed with a 15-minute TTL; password changes/resets revoke all prior JWTs via `passwordChangedAt`.
- **Multi-Tenant (`collegeId`) & RBAC Isolation:** Every institutional endpoint (`collegeAdmin`, placement drives, verifications, search, directory, notices, and Socket.io rooms) enforces strict tenant boundaries. AI endpoints enforce role separation (`403` if an alumni calls Student Career Assistant or a student calls Alumni Career Switcher).
- **Atomic AI Quota & Refund Safety:** Uses atomic MongoDB aggregation-pipeline `findOneAndUpdate` to verify token balances and enforce the 5-call UTC daily cap, automatically repairs legacy BSON numeric/date types, checks `OPENAI_API_KEY` before deducting tokens (`503 OPENAI_UNCONFIGURED`), and refunds tokens automatically on any upstream failure.
- **Tamper-Proof Payment Verification:** Razorpay orders are persisted in an authoritative server-side `Payment` ledger (`subscription` vs `donation`), verified using constant-time `crypto.timingSafeEqual` HMAC-SHA256, and transitioned atomically (`created → paid`) to block forged signatures (`400`), cross-purpose order confusion (`404`), amount/plan spoofing, and replay attacks (`409`).
- **Upload, URL & Export Sanitization:** In-memory Multer uploads (5 MB cap) verify binary magic bytes (`%PDF`, JPEG, PNG, WebP, GIF) against declared MIME types before streaming to Cloudinary; external URLs pass `http:`/`https:` allowlists (`safeHref`); notification redirects pass `safeInternalPath`; placement drive CSV exports neutralize spreadsheet formula injection.

---

## API & Real-Time Overview

### REST API Route Groups (`/api/*`)

| Route Prefix | Access Scope | Responsibilities |
| :--- | :--- | :--- |
| `/api/auth` | Public + Private (`authLimiter`) | Student/Alumni signup, login, lockout, forgot/reset password, change password |
| `/api/users` | Public portfolio + Role-scoped Private | Profile & media uploads, handle claim (`/u/:username`), directory, verification requests, mentor ratings, admin suspend/delete |
| `/api/colleges` | Public dropdown + `superAdmin` / `collegeAdmin` | Institution CRUD, stats, `collegeAdmin` assignment/creation |
| `/api/ai` | `student` (3 tools) · `alumni` (1 tool) (`aiLimiter`) | `/analyze-resume`, `/career-roadmap`, `/skills-gap` (1 token) · `/career-switch` (2 tokens) |
| `/api/mentorship` | `student` & `alumni` | Recommended mentors, mentorship requests, state-machine transitions & impact rewards |
| `/api/referrals` | `student` & `alumni` | Referral requests with PDF resume upload, 5-stage tracking, points & badges |
| `/api/drives` | College-scoped + `collegeAdmin` / `superAdmin` | Placement drive creation, eligibility checks, student applications, peer-data redaction, status updates |
| `/api/goals` | `student` only | Personal career goal Kanban CRUD with mentor notes |
| `/api/payment` | `student` only | Razorpay Credit Pass order creation & HMAC verification (`Monthly`, `Yearly`) |
| `/api/donations` | Authenticated campus members | Campaign & general campus donation orders, verification, donor receipts |
| `/api/notices` | College-scoped (`alumni`/`admin` create) | Announcements, Events, Webinars, Job Alerts, Opportunities + bulk broadcasts |
| `/api/chat` | Authenticated members | Chat requests, direct/group message history, Cloudinary media messages, edit & soft-delete |
| `/api/gamification` | Authenticated members | Institutional Top Alumni / Top Students leaderboards & live personal stats |
| `/api/activity` | Authenticated members | 7-day UTC rolling activity logs (`chats`, `applications`, `mentorships`) |
| `/api/notifications` | Authenticated members | Persistent notifications (90-day TTL), mark read, clear all |
| `/api/search` | Authenticated members | Regex-escaped search across campus members and placement drives |
| `/api/student` & `/api/alumni` | Respective roles | Role dashboard KPIs and skill-matched member suggestions |
| `/api/college-admin` | `collegeAdmin` (+ member reports/campaigns) | Campus stats, verification queue, campaigns, donations, moderation reports |
| `/api/super` & `/api/analytics` | `superAdmin` only | College onboarding request approval/rejection and 6-month platform analytics |

### Real-Time Socket.io Architecture
- **Authentication & Presence:** Validates JWT during the Socket.io handshake (rejecting blocked accounts and revoked tokens) and tracks multi-tab presence (`onlineStatus` updates only when a user's last active socket disconnects).
- **Authorized Rooms:** Personal room (`<userId>`), `global_community`, `<collegeId>_general`, `<collegeId>_students` (`student`/`collegeAdmin`), and `<collegeId>_alumni` (`alumni`/`collegeAdmin`).
- **Events:** `joinRoom`, `leaveRoom`, `sendMessage`, `receiveMessage`, `messageEdited`, `messageDeleted`, `onlineStatus`, `notification_<userId>`, `notification`, and `socketError`.

---

## Project Structure

```text
Campus-Nexus/
├── client/                        # React 18 + Vite 5 frontend (v2.0.0)
│   ├── public/assets/             # Full-bleed campus auth backdrop
│   ├── src/
│   │   ├── components/            # Shared shell, ui/ primitives, profile/, collegeAdmin/, superAdmin/
│   │   ├── contexts/              # AuthContext, SocketContext, ThemeContext
│   │   ├── pages/                 # 26 lazy-loaded route pages across all 4 roles
│   │   ├── services/              # Axios instance with JWT & 401 interceptors
│   │   └── utils/                 # Password policy & URL sanitization
│   ├── .env.example
│   ├── tailwind.config.js         # Warm editorial Light/Dark color palette & typography
│   └── vercel.json                # SPA rewrite + security headers
├── server/                        # Node.js + Express + Socket.io backend (v2.0.0)
│   ├── scripts/                   # Super Admin seed/rotate & legacy plan migration utilities
│   ├── src/
│   │   ├── config/                # Env bootstrap, CORS allowlist, DB, Cloudinary, Super Admin seeder
│   │   ├── controllers/           # 21 domain controllers
│   │   ├── middlewares/           # Auth/RBAC, sanitization, tiered rate limiters, magic-byte upload
│   │   ├── models/                # 16 Mongoose schemas
│   │   ├── routes/                # 21 Express route modules
│   │   ├── services/              # Socket.io real-time messaging & presence
│   │   └── utils/                 # Security helpers, notifications, Gmail SMTP templates
│   ├── tests/api.test.js          # 22 end-to-end integration & security tests
│   └── .env.example
├── docs/screenshots/              # 29 desktop screenshots across public & role workspaces
├── render.yaml                    # Render web service blueprint for server/
└── LICENSE                        # MIT License
```

---

## Local Setup & Configuration

### Prerequisites
- **Node.js** `v18+` (recommended `v20+` / `v22+`) and **npm**
- **MongoDB** (local instance or MongoDB Atlas cluster)
- Optional keys for external features: **OpenAI API**, **Razorpay**, **Cloudinary**, and **Gmail App Password**

### 1. Clone & Install Dependencies

```bash
git clone https://github.com/ijharul/Campus-Nexus.git
cd Campus-Nexus

# Backend dependencies
cd server && npm install

# Frontend dependencies
cd ../client && npm install
```

### 2. Configure Environment Variables

Copy the provided templates and fill in your credentials:

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

#### Backend (`server/.env`)

| Variable | Required | Description |
| :--- | :--- | :--- |
| `NODE_ENV` | Yes | `development`, `production`, or `test` |
| `PORT` | Yes | API port (default `5000`) |
| `MONGO_URI` | Yes | MongoDB connection URI |
| `JWT_SECRET` | Yes | Strong random secret (64+ chars recommended; required in production) |
| `JWT_EXPIRE` | Optional | Token lifetime (e.g., `30d`, defaults to `7d`) |
| `FRONTEND_URL` | Yes | Primary frontend origin (CORS allowlist + reset/approval email links) |
| `ALLOWED_ORIGINS` | Optional | Comma-separated extra CORS & Socket.io allowed origins |
| `SUPER_ADMIN_NAME` | Optional | Initial Super Admin display name (seeds only when no Super Admin exists) |
| `SUPER_ADMIN_EMAIL` | Optional | Initial Super Admin email |
| `SUPER_ADMIN_PASSWORD` | Optional | Strong initial Super Admin password (8–128 chars, mixed case, digit, symbol) |
| `SUPER_ADMIN_RESET_ON_BOOT` | Optional | Keep `false`; temporarily set `true` to rotate Super Admin password on boot |
| `OPENAI_API_KEY` | Optional | Enables AI Career Assistant & Career Switcher (`OPENAI_MODEL` overrides default `gpt-4o-mini`) |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | Optional | Enables Student Credit Passes & Alumni Donations |
| `CLOUDINARY_CLOUD_NAME` / `API_KEY` / `API_SECRET` | Optional | Enables avatar, PDF resume, and chat attachment uploads |
| `GMAIL_USER` / `GMAIL_APP_PASSWORD` | Optional | Enables password reset & college approval HTML emails |
| `ALLOW_DESTRUCTIVE_SCRIPTS` | Optional | Keep `false` (safety guard for `npm run db:reset` in production) |

#### Frontend (`client/.env`)

| Variable | Required | Description |
| :--- | :--- | :--- |
| `VITE_API_URL` | Yes | Backend REST base URL (default `http://localhost:5000/api`) |
| `VITE_SOCKET_URL` | Yes | Socket.io server origin (default `http://localhost:5000`) |
| `VITE_RAZORPAY_KEY_ID` | Optional | Razorpay public Checkout key ID |

### 3. Run Locally

```bash
# Terminal 1 — Start Backend API & Socket.io (http://localhost:5000)
cd server && npm run dev

# Terminal 2 — Start Frontend Dev Server (http://localhost:3000)
cd client && npm run dev
```

> **Admin Provisioning:** Self-registration (`/signup`) is intentionally limited to `student` and `alumni`. The initial `superAdmin` is seeded via environment variables on startup (and can be rotated anytime with `cd server && npm run superadmin:rotate`), after which Super Admins create colleges and assign `collegeAdmin` accounts directly from the Super Admin portal.

---

## Testing, Linting & Deployment

### Automated Backend Test Suite

The server ships with a self-contained **10-suite, 22-test** integration & security suite (`server/tests/api.test.js`) backed by `mongodb-memory-server` and `supertest` — no external MongoDB, OpenAI, or SMTP credentials required:

```bash
cd server && npm test
```

Coverage includes auth lockout & JWT revocation, multi-tenant `collegeId` isolation, placement drive eligibility & peer redaction, mentorship/referral state machines, Razorpay HMAC anti-tampering & anti-replay, role-segregated AI token reservation & refund safety, and Super Admin boot/rotation checks.

### Frontend Lint & Production Build

```bash
cd client
npm run lint   # ESLint with --max-warnings 0
npm run build  # Vite production bundle
```

### Deployment Blueprints
- **Frontend (Vercel):** Set root directory to `client`, configure `VITE_API_URL`, `VITE_SOCKET_URL`, and `VITE_RAZORPAY_KEY_ID`. `client/vercel.json` handles SPA rewrites and security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Permissions-Policy`, `Referrer-Policy`).
- **Backend (Render):** Deploy directly using the root [`render.yaml`](render.yaml) blueprint (`rootDir: server`, `npm install`, `npm start`) and configure the secret environment variables in the Render dashboard.

---

## License & Author

Distributed under the [MIT License](LICENSE).

**Ijharul Haque** — [Portfolio](https://ijharul-haque.vercel.app) · [GitHub](https://github.com/ijharul) · [LinkedIn](https://www.linkedin.com/in/ijharul-haque-896394300/)
