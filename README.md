# PREPORA

**AI-Powered Interview & Placement Preparation Platform**  
*Prepare. Perform. Progress.*

PREPORA is a career preparation platform built to help students and professionals prepare for technical interviews, evaluate skills, simulate company-specific recruitment processes, and improve placement readiness across three planned user roles: **Student**, **Mentor**, and **Administrator**.

> **Current Phase — Foundation + Task 5: Enterprise Authentication**  
> Completed: Monorepo foundation, shadcn/ui design system, live health check, and **Enterprise Authentication & Session Management**.  
> Deferred to upcoming phases: Role-Based Access Control (Task 6), Adaptive AI Interview Engine, AI Placement Readiness Engine, AI Recruiter Simulator, and Peer Challenge Arena.

---

## Project Structure

```text
PREPORA/
├── frontend/                  # Next.js (App Router) + TypeScript + Tailwind + shadcn/ui
│   ├── src/
│   │   ├── app/
│   │   │   ├── register/      # Registration with live password strength indicator
│   │   │   ├── login/         # Sign-in with lockout & unverified email handling
│   │   │   ├── verify-email/  # Token verification & resend flow
│   │   │   ├── forgot-password/
│   │   │   ├── reset-password/
│   │   │   ├── security/      # Protected Account Security hub (Password, Sessions, History, Alerts)
│   │   │   ├── sessions/      # Protected Active Sessions page
│   │   │   ├── login-history/ # Protected Login History page
│   │   │   ├── design-system/ # Interactive shadcn/ui & design token showcase
│   │   │   └── page.tsx       # Foundation overview & live backend status
│   │   ├── components/
│   │   │   ├── auth/          # AuthCardShell, PasswordStrengthMeter, ProtectedRoute, security panels
│   │   │   ├── ui/            # shadcn/ui primitives (Radix UI + Tailwind CSS variables)
│   │   │   ├── shared/        # Reusable PREPORA primitives (AppButton, StatCard, etc.)
│   │   │   ├── layout/        # AppShell, SiteHeader (auth-aware + mobile Sheet), SiteFooter
│   │   │   └── common/        # BrandLogo, ThemeToggle, SystemHealthPanel, views
│   │   ├── context/           # ThemeProvider, AppProviders, AuthProvider
│   │   ├── hooks/             # useBackendHealth, useIsMobile
│   │   ├── services/          # api.ts (credentials + CSRF header), auth.service.ts, health.service.ts
│   │   ├── lib/               # cn(), password-policy.ts, formatters, public env helper
│   │   ├── types/             # Shared frontend TypeScript interfaces
│   │   ├── constants/         # Brand metadata, navigation, roadmap
│   │   └── styles/            # Global CSS & semantic HSL design tokens
│   ├── .env.example
│   └── package.json
│
├── backend/                   # Node.js + Express.js + TypeScript + Mongoose
│   ├── src/
│   │   ├── config/            # env.ts (Zod + security policies), cors.ts, database.ts
│   │   ├── controllers/       # auth.controller.ts, health.controller.ts
│   │   ├── middleware/        # auth.middleware.ts, rateLimiters.ts, errorHandler.ts, requestLogger.ts
│   │   ├── models/            # User, Session, LoginActivity, SecurityAlert, EmailVerificationToken, PasswordResetToken, PasswordHistory
│   │   ├── routes/            # auth.routes.ts, health.routes.ts, index.ts
│   │   ├── services/          # auth.service.ts, security.service.ts, email.service.ts, health.service.ts, ai/
│   │   ├── validators/        # auth.validator.ts, common.validator.ts
│   │   ├── utils/             # crypto.ts, jwt.ts, cookies.ts, device.ts, ApiError.ts, ApiResponse.ts
│   │   ├── app.ts
│   │   └── server.ts
│   ├── .env.example
│   └── package.json
│
├── scripts/
│   └── dev.mjs                # Starts backend (4001) and frontend (4000) concurrently
├── .gitignore
├── package.json
└── README.md
```

---

## Enterprise Authentication API (`/api/v1/auth`)

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/csrf` | Public | Issues `prepora_csrf` cookie for double-submit CSRF protection |
| `POST` | `/register` | Public (rate limited) | Creates default `student` account, hashes password, sends verification email |
| `POST` | `/verify-email` | Public (rate limited) | Verifies email with one-time hashed token |
| `POST` | `/resend-verification` | Public (rate limited) | Issues fresh verification token for unverified accounts |
| `POST` | `/login` | Public (rate limited) | Authenticates user, enforces lockout & verification, sets HTTP-only cookies |
| `POST` | `/refresh` | Cookie + CSRF | Rotates refresh token and issues new access token |
| `POST` | `/logout` | Cookie + CSRF | Revokes server-side session and clears auth cookies |
| `POST` | `/forgot-password` | Public (rate limited) | Issues hashed time-limited reset token (enumeration-safe) |
| `POST` | `/reset-password` | Public (rate limited) | Resets password, checks history, revokes all active sessions |
| `POST` | `/change-password` | Auth + Verified + CSRF | Verifies current password, updates history, optionally revokes other sessions |
| `GET` | `/me` | Auth | Returns sanitized user profile & current session ID |
| `GET` | `/sessions` | Auth | Lists active non-revoked sessions with device details |
| `DELETE` | `/sessions/others` | Auth + CSRF | Terminates all active sessions except current |
| `DELETE` | `/sessions/:sessionId` | Auth + CSRF | Terminates a specific session immediately |
| `GET` | `/login-history` | Auth | Paginated login activity audit trail |
| `GET` | `/security-alerts` | Auth | Paginated security alerts with unread count |
| `PATCH` | `/security-alerts/:alertId/read` | Auth + CSRF | Marks a security alert as read |

---

## Environment Configuration

Copy the example environment files before running the servers:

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
PASSWORD_EXPIRY_DAYS=0
COOKIE_DOMAIN=

# Gemini AI (server-side only)
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-2.0-flash
GEMINI_TIMEOUT_MS=30000

# Nodemailer SMTP
EMAIL_HOST=smtp.example.com
EMAIL_PORT=587
EMAIL_SECURE=false
EMAIL_USER=your_smtp_username
EMAIL_PASSWORD=your_smtp_password
EMAIL_FROM=PREPORA <no-reply@prepora.local>

# CORS allowlist & email link base URL
FRONTEND_URL=http://localhost:4000
```

### Frontend (`frontend/.env.local`)

```env
NEXT_PUBLIC_API_URL=http://localhost:4001/api/v1
NEXT_PUBLIC_APP_NAME=PREPORA
```

---

## Email Configuration (Nodemailer SMTP)

- **Development / Testing:** Use [Mailtrap](https://mailtrap.io/), Mailpit, or Ethereal SMTP credentials in `backend/.env` so you can inspect real verification, password reset, and security alert emails.
- **Production:** Use a transactional SMTP provider (Postmark, Resend SMTP, AWS SES, SendGrid) with `EMAIL_SECURE=true` (for port `465`) or STARTTLS on port `587`.
- When SMTP variables are omitted, the backend does **not** fake delivery: it logs a warning and returns `emailSent: false`.

---

## Running & Verifying

```bash
npm run dev          # Starts backend (port 4001) and frontend (port 4000)
npm run typecheck    # TypeScript checks for both workspaces
npm run lint         # ESLint checks for both workspaces
npm run build        # Production builds for both workspaces
```

Health check: `GET http://localhost:4001/api/v1/health`
