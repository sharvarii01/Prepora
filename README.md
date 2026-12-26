# PREPORA

**AI-Powered Interview & Placement Preparation Platform**  
*Prepare. Perform. Progress.*

PREPORA is a full-stack career preparation platform that helps students and professionals practice adaptive technical interviews, simulate company-specific recruitment rounds, measure placement readiness from real resumes and interview data, and compete in AI-evaluated peer challenges — across three role-based workspaces: **Student**, **Mentor**, and **Administrator**.

> **Status: All 6 Core Modules Completed**  
> Built on one unified Next.js + Express + MongoDB + shadcn/ui architecture with live AI integration (**Groq** by default, optional **Google Gemini**), HTTP-only cookie authentication, and server-enforced RBAC.

---

## Completed Modules

| Module | Status | Key Capabilities |
| --- | --- | --- |
| **Task 1 — Adaptive AI Interview Engine** | Completed | Dynamic question generation across 9 technical domains (`Java`, `Python`, `JavaScript`, `React`, `SQL`, `DSA`, `DBMS`, `Operating Systems`, `Computer Networks`), real-time difficulty adaptation, 5-dimension evaluation, skip handling, and comprehensive post-interview reports. |
| **Task 2 — AI Placement Readiness Engine** | Completed | In-memory PDF resume upload (`multer` + `pdf-parse`, 5 MB limit) & AI extraction, skill assessments (explicit self-ratings stored separately, blended once `75%` evidence / `25%` self), admin-configurable deterministic weighted scoring (`0–100`), candidate classification (`Placement Ready`, `Needs Improvement`, `Requires Strong Preparation`, plus `High Potential` requiring score + 30-day growth), personalized learning roadmaps (with history, completed items, and outdated flag), progress tracking, and automatic refresh after interviews/simulations or admin config changes. |
| **Task 3 — AI Recruiter Simulator** | Completed | 8 configurable company simulation profiles (`Google`, `Amazon`, `Microsoft`, `TCS`, `Infosys`, `Wipro`, `Accenture`, `Startups`), 8 target roles, 6 interview rounds (`Technical`, `DSA & Coding`, `System Design`, `Project Discussion`, `HR`, `Managerial`), skipped/unanswered scored as `0`, repeated-answer & duplicate-question guards, session history, retries, and company-aligned AI feedback. Reuses Task 1 models and adaptive difficulty logic. |
| **Task 4 — Peer Challenge Arena** | Completed | 6 challenge categories (`HR`, `Technical`, `Aptitude`, `Domain-Specific`, `DSA`, `Communication Skills`), background daily/weekly auto-generation with partial unique index, admin-only manual generation (`challenge:manage`), duplicate-submission prevention, live AI evaluation, server-side XP/levels & derived named rank tiers (`Bronze`–`Diamond`), stale-aware UTC streaks, 8 seeded achievement badges, global/weekly/monthly/category leaderboards, and ranking history. |
| **Task 5 — Enterprise Authentication** | Completed | Registration with live password strength meter, Nodemailer email verification, HTTP-only `prepora_access` & rotating `prepora_refresh` cookies, long-lived `prepora_device_id` cookie, double-submit CSRF protection, enumeration-safe `forgot-password` / `resend-verification`, atomic lockout & rate limiting, 90-day default password expiry, device-tracked sessions (with refresh-cookie logout fallback), login history, password history, and security alerts. |
| **Task 6 — Role-Based Access Control (RBAC)** | Completed | 31 granular permissions, 3 seeded system roles (`student`, `mentor`, `administrator`), non-admin privilege-escalation guards, permission-based mentor/student eligibility (`dashboard:mentor` / `dashboard:student`), extensible role/permission management, mentor-student assignment scoping with cross-module review & feedback, cascading arena cleanup on user deletion, protected frontend routes, and administrative audit logging. |

---

## Tech Stack

- **Frontend:** Next.js `15.2.9` (App Router), React `19`, TypeScript, Tailwind CSS, **shadcn/ui** (29 Radix UI primitives), Lucide React, Recharts (`ChartContainer`), Framer Motion
- **Backend:** Node.js (`>=20`), Express.js, TypeScript, Zod validation, Helmet, CORS, Multer, `pdf-parse`, Nodemailer, `bcryptjs`, JWT
- **Database:** MongoDB & Mongoose ODM (**35 models** across auth, RBAC, interviews, recruiter simulations, readiness, and arena)
- **AI Layer:** Server-side dual-provider service supporting **Groq** (`openai/gpt-oss-120b` default) and **Google Gemini** (`gemini-2.0-flash`), with timeout handling and strict Zod response parsing

---

## Project Structure

```text
PREPORA/
├── frontend/                        # Next.js (App Router) on port 4000
│   ├── src/
│   │   ├── app/
│   │   │   ├── page.tsx             # Platform overview & live backend health status
│   │   │   ├── design-system/       # Interactive shadcn/ui & design token showcase
│   │   │   ├── register/            # Registration with live password strength meter
│   │   │   ├── login/               # Sign-in with lockout & verification handling
│   │   │   ├── verify-email/        # Email token verification & resend flow
│   │   │   ├── forgot-password/     # Password reset request flow
│   │   │   ├── reset-password/      # Tokenized password reset flow
│   │   │   ├── security/            # Account security hub (Password, Sessions, History, Alerts)
│   │   │   ├── sessions/            # Active sessions management
│   │   │   ├── login-history/       # Paginated login audit trail
│   │   │   ├── unauthorized/        # RBAC access-denied screen
│   │   │   ├── dashboard/           # Student dashboard (permission-driven cards & mentors)
│   │   │   ├── mentor/              # Mentor dashboard & assigned students overview
│   │   │   ├── admin/               # Admin RBAC, users, mentors, audit logs & readiness weights
│   │   │   ├── interviews/          # Adaptive AI Interview Studio & [interviewId] workspace
│   │   │   ├── recruiter/           # AI Recruiter Simulator, history/ & [sessionId] workspace
│   │   │   ├── readiness/           # Placement Readiness Engine (Resume, Skills, Score, Roadmap, History)
│   │   │   └── challenges/          # Peer Challenge Arena, [challengeId], leaderboard/ & achievements/
│   │   ├── components/
│   │   │   ├── ui/                  # 29 shadcn/ui components
│   │   │   ├── shared/              # Reusable PREPORA primitives (AppButton, StatCard, PageHeader, etc.)
│   │   │   ├── layout/              # AppShell, SiteHeader (RBAC-aware + mobile Sheet), SiteFooter
│   │   │   ├── auth/                # ProtectedRoute, AuthCardShell, PasswordStrengthMeter, security panels
│   │   │   ├── admin/               # ReadinessConfigPanel & admin widgets
│   │   │   └── common/              # BrandLogo, ThemeToggle, SystemHealthPanel
│   │   ├── context/                 # ThemeProvider, AppProviders, AuthProvider
│   │   ├── hooks/                   # Custom hooks (useBackendHealth, useIsMobile)
│   │   ├── services/                # api.ts (cookies, CSRF, single-flight refresh) & domain services
│   │   ├── lib/                     # Utilities, password policy, formatters, public env helper
│   │   ├── types/                   # Shared TypeScript interfaces
│   │   ├── constants/               # Brand metadata, navigation, module registry
│   │   └── styles/                  # Global CSS & HSL design tokens (light/dark)
│   ├── .env.example
│   └── package.json
│
├── backend/                         # Express.js + TypeScript + Mongoose on port 4001
│   ├── src/
│   │   ├── config/                  # env.ts (Zod), cors.ts, database.ts, permissions.ts, recruiter-profiles.ts, achievements.ts
│   │   ├── controllers/             # auth, rbac, dashboard, interview, readiness, recruiter, arena, health
│   │   ├── middleware/              # auth.middleware.ts, rbac.middleware.ts, rateLimiters.ts, validateRequest.ts, errorHandler.ts
│   │   ├── models/                  # 35 Mongoose models exported from models/index.ts
│   │   ├── routes/                  # Modular routers mounted under /api/v1
│   │   ├── services/                # Business logic, scoring engines, seeders, email, and ai/ provider layer
│   │   ├── scripts/                 # promote-admin.ts CLI utility
│   │   ├── validators/              # Zod request validation schemas
│   │   ├── utils/                   # crypto, jwt, cookies, device parsing, ApiError, ApiResponse, asyncHandler
│   │   ├── app.ts
│   │   └── server.ts                # Connects MongoDB, seeds RBAC/recruiter profiles/achievements, starts API
│   ├── .env.example
│   └── package.json
│
├── scripts/
│   └── dev.mjs                      # Runs backend (4001) and frontend (4000) concurrently
├── .gitignore
├── package.json
└── README.md
```

---

## API Overview (`/api/v1`)

All protected mutation routes require HTTP-only session cookies and the `X-CSRF-Token` double-submit header.

### Health — `/api/v1/health`
| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/` | Public | Service status, uptime, and live MongoDB connectivity state |

### Enterprise Authentication — `/api/v1/auth`
| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/csrf` | Public | Issues `prepora_csrf` cookie for double-submit CSRF protection |
| `POST` | `/register` | Public (rate limited) | Creates default `student` account, hashes password, sends verification email |
| `POST` | `/verify-email` | Public (rate limited) | Verifies email with one-time hashed token |
| `POST` | `/resend-verification` | Public (rate limited) | Issues fresh verification token for unverified accounts |
| `POST` | `/login` | Public (rate limited) | Authenticates user, enforces lockout & verification, sets HTTP-only cookies |
| `POST` | `/refresh` | Cookie + CSRF | Rotates refresh token and issues new access token |
| `POST` | `/logout` | Cookie + CSRF | Revokes server-side session and clears auth cookies |
| `POST` | `/forgot-password` | Public (rate limited) | Sends hashed time-limited reset token (enumeration-safe) |
| `POST` | `/reset-password` | Public (rate limited) | Resets password, checks password history, revokes all active sessions |
| `POST` | `/change-password` | Auth + Verified + CSRF | Verifies current password, updates history, optionally revokes other sessions |
| `GET` | `/me` | Auth | Returns sanitized user profile & current session ID |
| `GET` | `/sessions` | Auth | Lists active non-revoked sessions with device metadata |
| `DELETE` | `/sessions/others` | Auth + CSRF | Terminates all active sessions except current |
| `DELETE` | `/sessions/:sessionId` | Auth + CSRF | Terminates a specific session immediately |
| `GET` | `/login-history` | Auth | Paginated login activity trail |
| `GET` | `/security-alerts` | Auth | Paginated security alerts with unread count |
| `PATCH` | `/security-alerts/:alertId/read` | Auth + CSRF | Marks a security alert as read |

### RBAC & Role Dashboards — `/api/v1/rbac` & `/api/v1/dashboards`
| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/rbac/permissions/me` | Auth | Returns resolved permissions for the signed-in user |
| `GET` | `/rbac/permissions` | `permission:read` | Lists permission catalog |
| `GET` / `POST` | `/rbac/roles` | `role:read` / `role:manage` | Lists roles or creates custom roles |
| `PATCH` | `/rbac/roles/:roleId/permissions` | `permission:manage` | Syncs permissions assigned to a role |
| `GET` | `/rbac/users` | `user:read` | Lists users with pagination and filtering |
| `PATCH` | `/rbac/users/:userId/role` | `role:manage` | Assigns/updates user role (audited) |
| `PATCH` | `/rbac/users/:userId/status` | `user:manage_status` | Activates or deactivates an account |
| `DELETE` | `/rbac/users/:userId` | `user:delete` | Deletes a user account |
| `GET` | `/rbac/mentors` | `mentor:assign` or `user:read` | Lists mentors |
| `GET` / `POST` / `DELETE` | `/rbac/mentor-assignments` (`/:assignmentId`) | `mentor:assign` | Manages mentor-student pairings |
| `GET` | `/rbac/audit-logs` | `audit:read` | Queries administrative audit logs |
| `GET` | `/dashboards/student` | `dashboard:student` | Student dashboard payload & assigned mentors |
| `GET` | `/dashboards/mentor` | `dashboard:mentor` | Mentor dashboard & assigned students |
| `GET` | `/dashboards/mentor/students/:studentId` | `mentor:students:read` (+ scoped) | Assigned student detail view |
| `GET` | `/dashboards/admin` | `dashboard:admin` | Admin platform overview & stats |

### Adaptive AI Interview Engine — `/api/v1/interviews`
| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/status` | Auth | Active AI provider/model readiness status |
| `GET` | `/` | `interview:read` | Lists user's interview sessions |
| `POST` | `/` | `interview:create` + CSRF | Initializes adaptive interview & generates first question |
| `GET` | `/:interviewId` | `interview:read` | Fetches interview questions, answers, progress & report |
| `POST` | `/:interviewId/answer` | `interview:create` + CSRF | Evaluates answer via AI, adjusts difficulty, generates next question |
| `POST` | `/:interviewId/skip` | `interview:create` + CSRF | Skips current question and advances session |
| `POST` | `/:interviewId/end` | `interview:create` + CSRF | Finalizes session and generates comprehensive interview report |

### AI Placement Readiness Engine — `/api/v1/readiness`
| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/dashboard` | `readiness:track` | Returns readiness score, classification, skills, resume, roadmap & history |
| `POST` | `/resume` | `resume:upload` + CSRF | Uploads PDF resume (`multipart/form-data`, max 5 MB), extracts & analyzes via AI |
| `POST` | `/skills/assess` | `readiness:track` + CSRF | Submits skill self-assessment & triggers weighted recalculation |
| `POST` | `/recalculate` | `readiness:track` + CSRF | Recalculates deterministic readiness score & snapshots history |
| `POST` | `/roadmap` | `readiness:track` + CSRF | Generates personalized learning roadmap via AI |
| `PATCH` | `/roadmap/:roadmapId/items/:itemId` | `readiness:track` + CSRF | Marks roadmap recommendation items complete/incomplete |
| `GET` / `PATCH` | `/config` | Auth / `platform:manage` + CSRF | Views or updates configurable scoring weights & classification thresholds |

### AI Recruiter Simulator — `/api/v1/recruiter`
| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/companies` | `simulation:access` | Lists 8 seeded company profiles, target roles & interview rounds |
| `GET` | `/sessions` | `simulation:access` | Lists user's company simulation history |
| `POST` | `/sessions` | `simulation:access` + CSRF | Starts a configured company-specific simulation session |
| `GET` | `/sessions/:sessionId` | `simulation:access` | Loads simulation workspace, round progress & evaluation report |
| `POST` | `/sessions/:sessionId/answer` | `simulation:access` + CSRF | Submits answer for AI evaluation & adaptive follow-up |
| `POST` | `/sessions/:sessionId/skip` | `simulation:access` + CSRF | Skips current prompt |
| `POST` | `/sessions/:sessionId/end` | `simulation:access` + CSRF | Completes simulation and generates company-specific report |
| `POST` | `/sessions/:sessionId/retry` | `simulation:access` + CSRF | Starts a fresh retry using the same company/role configuration |

### Peer Challenge Arena — `/api/v1/challenges`
| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/arena` | `challenge:participate` | Arena overview (AI status, featured daily/weekly challenges, user stats) |
| `GET` | `/` | `challenge:participate` or `challenge:manage` | Filterable, paginated challenge listing |
| `POST` | `/generate` | `challenge:manage` + CSRF | Generates a new AI challenge stored in MongoDB (daily/weekly system challenges auto-generate in background) |
| `GET` | `/:challengeId` | `challenge:participate` or `challenge:manage` | Challenge prompt & user submission/evaluation (never leaks rubric key points) |
| `POST` | `/:challengeId/submit` | `challenge:participate` + CSRF | Evaluates solution via AI, prevents duplicates (`409`), awards XP, updates streak & unlocks badges |
| `GET` | `/leaderboard` | `leaderboard:read` | Paginated live leaderboard (`global`, `weekly`, `monthly`, `category`) |
| `GET` | `/achievements` | `challenge:participate` | Returns all 8 seeded badges with unlocked status and timestamps |
| `GET` | `/stats/me` | `challenge:participate` | User Arena summary, category score breakdown & ranking history |

---

## Automatic Startup Seeding

When `backend` starts and connects to MongoDB, it idempotently verifies/seeds:
1. **31 RBAC permissions** and **3 system roles** (`student`, `mentor`, `administrator`)
2. **8 company simulation profiles** (`google`, `amazon`, `microsoft`, `tcs`, `infosys`, `wipro`, `accenture`, `startups`)
3. **8 Peer Challenge Arena achievement badges**

To promote an existing verified user to `administrator`:

```bash
npm --prefix backend run build
node backend/dist/scripts/promote-admin.js <user-email>
```

---

## Environment Configuration

Copy [backend/.env.example](backend/.env.example) → `backend/.env` and [frontend/.env.example](frontend/.env.example) → `frontend/.env.local`. Never commit real `.env` files.

### Backend (`backend/.env`)

```env
PORT=4001
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/prepora

# Custom JWT (minimum 32 characters each in production)
JWT_SECRET=your_super_secret_access_jwt_key_min_32_chars
JWT_REFRESH_SECRET=your_super_secret_refresh_jwt_key_min_32_chars
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# Security & Session Policies
BCRYPT_SALT_ROUNDS=12
EMAIL_VERIFICATION_EXPIRES_HOURS=24
PASSWORD_RESET_EXPIRES_MINUTES=30
AUTH_MAX_FAILED_ATTEMPTS=5
AUTH_LOCKOUT_MINUTES=15
SESSION_MAX_CONCURRENT=5
SESSION_INACTIVITY_HOURS=72
PASSWORD_HISTORY_COUNT=5
PASSWORD_EXPIRY_DAYS=90
COOKIE_DOMAIN=

# AI Service Configuration (Groq default, Google Gemini optional — server-side only)
AI_PROVIDER=groq
GROQ_API_KEY=your_groq_api_key_here
GROQ_MODEL=openai/gpt-oss-120b
AI_TIMEOUT_MS=30000
AI_USER_MAX_REQUESTS_PER_MINUTE=20
AI_GLOBAL_MAX_REQUESTS_PER_MINUTE=120
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-2.0-flash
GEMINI_TIMEOUT_MS=30000

# Email Delivery Configuration (Nodemailer SMTP)
EMAIL_HOST=smtp.example.com
EMAIL_PORT=587
EMAIL_SECURE=false
EMAIL_USER=your_smtp_username
EMAIL_PASSWORD=your_smtp_password
EMAIL_FROM=PREPORA <no-reply@prepora.local>

# Frontend Origin (CORS allowlist & email link base)
FRONTEND_URL=http://localhost:4000
```

### Frontend (`frontend/.env.local`)

```env
NEXT_PUBLIC_API_URL=http://localhost:4001/api/v1
NEXT_PUBLIC_APP_NAME=PREPORA
```

---

## Email Configuration (Nodemailer SMTP)

- **Development / Testing:** Use [Mailtrap](https://mailtrap.io/), Mailpit, or Ethereal SMTP credentials in `backend/.env` to inspect verification, password reset, and security alert emails.
- **Production:** Switch to a transactional SMTP provider (Postmark, Resend SMTP, AWS SES, SendGrid) so users receive real emails directly in their inboxes. Use `EMAIL_SECURE=true` on port `465` or STARTTLS on port `587`.
- When SMTP variables are omitted, the backend does **not** fake delivery — it logs a warning and returns `emailSent: false`.

---

## Running & Verifying

```bash
npm run install:all        # Install backend and frontend dependencies
npm run dev                # Start backend (port 4001) and frontend (port 4000) concurrently
npm --prefix backend test  # Run automated backend tests (isolated test DBs, stubbed AI, no SMTP)
npm run typecheck          # TypeScript checks for both workspaces
npm run lint               # ESLint checks for both workspaces
npm run build              # Production builds for both workspaces (25 Next.js routes)
npm run format:check       # Prettier formatting check
```

Health check: `GET http://localhost:4001/api/v1/health`

Frontend app: `http://localhost:4000`
