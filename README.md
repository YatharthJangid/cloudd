# PulseOps — Incident & Runbook Triage Board

PulseOps is a full-stack incident management and runbook triage platform built for on-call SRE and engineering teams. It provides a strict incident lifecycle state machine with mandatory Root Cause Analysis (RCA) on resolution, automatic parent service health synchronization, runbook linking and full-text search, MongoDB `$facet` MTTR analytics, and an alert simulator for reproducing production outage workflows end to end.

---

## Core Features & Workflows

- **Enforced Incident State Machine** (`server/src/services/incident.service.js`):
  - Permitted transitions:
    - `OPEN` → `INVESTIGATING` | `MITIGATED`
    - `INVESTIGATING` → `MITIGATED` | `RESOLVED`
    - `MITIGATED` → `RESOLVED` | `INVESTIGATING`
    - `RESOLVED` → `INVESTIGATING` (reopen)
  - Disallowed transitions (e.g., `OPEN` → `RESOLVED`) are rejected with HTTP `400` (`INVALID_STATE_TRANSITION`).
  - Transitioning to `RESOLVED` requires a non-empty `rootCause`, records `resolvedAt`, and calculates `resolutionMinutes`.
  - Reopening from `RESOLVED` to `INVESTIGATING` clears `resolvedAt` and `resolutionMinutes` back to `null`.
  - Optimistic concurrency filter (`{ _id, status: expectedStatus }`) returns `409` (`CONFLICT`) on racing status updates.
- **Automatic Parent `Service.status` Sync**:
  - On incident creation and every status transition, `incidentRepository.getServiceHealthSignals(serviceId)` evaluates active incidents for that service:
    - `down` if at least one `P1` incident is `OPEN` or `INVESTIGATING`.
    - `degraded` if any incident is `OPEN`, `INVESTIGATING`, or `MITIGATED` (and no open/investigating `P1`).
    - `healthy` when all incidents for the service are `RESOLVED` (or none exist).
- **MongoDB `$facet` Analytics & Alert Simulator**:
  - `GET /api/analytics/summary` computes `countsByStatus`, `activeBySeverity`, `mttrOverall`, `mttrBySeverity`, and per-service aggregates (`byService`) in one `$facet` aggregation pipeline, merged in `analyticsService.summary()` with all services so zero-incident services appear with `totalIncidents: 0`, `activeIncidents: 0`, and `avgMttrMinutes: null`.
  - `POST /api/incidents/simulate` rotates through three realistic outage scenarios (`auth-gateway` P1 JWT signature spike, `billing-worker` P2 Stripe webhook DLQ overflow, `telemetry-ingestor` P2 Kafka consumer lag), attaches the matching runbook, logs an `AUTOMATED_ALERT` timeline entry, and updates the parent service health status.
- **Role-Based Access Control (RBAC)**:

  | Capability | `admin` | `responder` | Unauthenticated |
  | --- | :---: | :---: | :---: |
  | `GET /api/health`, `POST /api/auth/register`, `POST /api/auth/login` | Yes | Yes | Yes |
  | `GET /api/auth/me`, `GET /api/analytics/summary` | Yes | Yes | `401` |
  | `GET /api/services` | Yes | Yes | `401` |
  | `POST /api/services`, `PATCH /api/services/:id` | Yes | `403` | `401` |
  | `GET /api/runbooks`, `GET /api/runbooks/:id` | Yes | Yes | `401` |
  | `POST /api/runbooks`, `PATCH /api/runbooks/:id`, `DELETE /api/runbooks/:id` | Yes | `403` | `401` |
  | `GET /api/incidents`, `GET /api/incidents/:id`, `POST /api/incidents`, `POST /api/incidents/simulate`, `PATCH /api/incidents/:id/status`, `POST /api/incidents/:id/timeline`, `PATCH /api/incidents/:id/assign` | Yes | Yes | `401` |

- **Runbook Library & Safe Reference Cleanup**:
  - Supports filtering by `serviceId` and MongoDB `$text` search across `title`, `summary`, and `tags`.
  - Deleting a runbook (`DELETE /api/runbooks/:id`) executes `incidentRepository.clearRunbookReference(id)` (`$unset: { runbookId: 1 }`) before deleting the runbook document so incidents never retain dangling `runbookId` references.

---

## Tech Stack

| Layer | Technologies & Version Ranges (from `package.json`) |
| --- | --- |
| **Frontend (`client/`)** | React `^19.0.0`, React Router `^7.4.0`, Axios `^1.8.4`, Tailwind CSS `^4.0.15` (`@tailwindcss/vite`), Lucide React `^0.483.0`, Vite `^6.2.3` |
| **Backend (`server/`)** | Node.js (ES Modules), Express `^5.1.0`, Mongoose `^8.12.1`, Zod `^3.24.2`, `jsonwebtoken` `^9.0.2`, `bcryptjs` `^2.4.3`, `helmet` `^8.0.0`, `cors` `^2.8.5`, `express-rate-limit` `^7.5.0`, `morgan` `^1.10.0`, `dotenv` `^16.4.7` |
| **Database** | MongoDB `7` (`mongo:7` in `docker-compose.yml`) |
| **Testing & Dev Tooling** | Vitest `^3.0.8`, Supertest `^7.0.0`, `concurrently` `^9.1.2` |

---

## Application Architecture & Data Model

### Request Flow

Backend code in `server/src/` follows a strict unidirectional dependency chain (`AGENTS.md`):

```mermaid
flowchart LR
  UI["React 19 SPA<br/>(Vite / Tailwind v4)"] -->|Axios + Bearer JWT| Routes["Routes<br/>(auth / rate-limit / Zod validate)"]
  Routes --> Controllers["Controllers<br/>(extract req.validated)"]
  Controllers --> Services["Services<br/>(state machine, RBAC, MTTR merge)"]
  Services --> Repositories["Repositories<br/>(Mongoose queries & $facet)"]
  Repositories --> Models["Models<br/>(Mongoose schemas & indexes)"]
  Models --> Mongo[("MongoDB 7")]
```

- **Express 5 Compatibility**: `server/src/middleware/validate.js` writes parsed `body`, `query`, and `params` to `req.validated` instead of reassigning `req.query` (read-only getter in Express 5).
- **Canonical Error Envelope**: All errors flow through `server/src/middleware/errorHandler.js` and return `{ "error": { "code", "message", "details" } }`, mapping `ZodError` (`400 VALIDATION_ERROR`), `CastError` (`400 INVALID_ID`), Mongoose `ValidationError` (`400 VALIDATION_ERROR`), duplicate key `11000` (`409 CONFLICT`), JWT errors (`401 UNAUTHORIZED`), and `AppError`.

### API Endpoints

| Method & Path | Auth / Role | Request Query / Body | Purpose |
| --- | --- | --- | --- |
| `GET /api/health` | Public | — | Server uptime and MongoDB connection state |
| `POST /api/auth/register` | Public (rate-limited) | `{ name, email, password }` | Register a `responder` account and return JWT |
| `POST /api/auth/login` | Public (rate-limited) | `{ email, password }` | Authenticate user and return JWT |
| `GET /api/auth/me` | Authenticated | — | Return current authenticated user |
| `GET /api/services` | Authenticated | `?status=&tier=` | List services sorted by name |
| `POST /api/services` | `admin` | `{ name, slug, ownerTeam, tier?, repoUrl?, onCallEmail?, status? }` | Create service |
| `PATCH /api/services/:id` | `admin` | Partial service fields | Update service metadata/status |
| `GET /api/runbooks` | Authenticated | `?serviceId=&q=` | List/search runbooks |
| `GET /api/runbooks/:id` | Authenticated | — | Fetch single runbook |
| `POST /api/runbooks` | `admin` | `{ title, serviceId, severityScope?, summary?, steps, tags? }` | Create runbook (verifies `serviceId`) |
| `PATCH /api/runbooks/:id` | `admin` | Partial runbook fields | Update runbook |
| `DELETE /api/runbooks/:id` | `admin` | — | Unset `Incident.runbookId` refs and delete runbook |
| `GET /api/incidents` | Authenticated | `?status=&severity=&serviceId=&q=&page=&limit=` | Paginated triage list with populated `serviceId` |
| `POST /api/incidents/simulate` | Authenticated | `{}` | Create rotating simulated outage alert |
| `GET /api/incidents/:id` | Authenticated | — | Fetch incident with populated refs & timeline |
| `POST /api/incidents` | Authenticated | `{ title, description, serviceId, severity, assigneeId?, runbookId? }` | Declare incident & sync service health |
| `PATCH /api/incidents/:id/status` | Authenticated | `{ status, rootCause?, note? }` | Execute state transition & sync service health |
| `POST /api/incidents/:id/timeline` | Authenticated | `{ note }` | Append `UPDATE` entry to incident timeline |
| `PATCH /api/incidents/:id/assign` | Authenticated | `{ assigneeId }` (`string \| null`) | Assign or unassign responder |
| `GET /api/analytics/summary` | Authenticated | — | `$facet` status, severity, MTTR, and service metrics |

### MongoDB Schema & Indexing Decisions

- **Embedded `timeline` vs Referenced Entities**:
  - `Incident.timeline` is embedded as subdocuments (`{ action, note, actorId, createdAt }`) because timeline entries are strictly scoped to a single incident, always displayed together in the incident drawer, and appended atomically alongside status updates via `$push`.
  - `Service`, `Runbook`, and `User` are referenced by `ObjectId` so service metadata, user profiles, and runbook procedures remain normalized and updatable without rewriting historical incidents.
- **Indexes Defined on Models**:
  - `User` (`server/src/models/User.js`): unique index on `email`, single-field index on `role`.
  - `Service` (`server/src/models/Service.js`): unique index on `slug`, compound index `{ tier: 1, status: 1 }`, single-field index `{ ownerTeam: 1 }`.
  - `Runbook` (`server/src/models/Runbook.js`): text index `{ title: 'text', summary: 'text', tags: 'text' }`, single-field index `{ serviceId: 1 }`.
  - `Incident` (`server/src/models/Incident.js`): compound indexes `{ status: 1, severity: 1, createdAt: -1 }` and `{ serviceId: 1, status: 1, createdAt: -1 }`, text index `{ title: 'text', description: 'text' }`.
- **`$facet` MTTR Pipeline (`incidentRepository.getAnalytics`)**:
  - Computes five parallel top-level facet branches (`countsByStatus`, `activeBySeverity`, `mttrOverall`, `mttrBySeverity`, `byService`) without nesting `$facet` stages (MongoDB forbids nested `$facet` with `code: 40600`).
  - `mttrOverall` and `mttrBySeverity` filter `{ status: 'RESOLVED', resolutionMinutes: { $type: 'number' } }` so missing or null durations never produce `NaN`.
  - `byService` joins `from: 'services'` via `$lookup`, and `analyticsService.summary()` merges every service from `serviceRepository.findAll()` so zero-incident services still appear with `totalIncidents: 0`, `activeIncidents: 0`, and `avgMttrMinutes: null`.

---

## Setup, Installation & Running the Application

### Prerequisites

- Node.js 20+ (tested with Node `v24.15.0`)
- Docker & Docker Compose (or local MongoDB 7 on port `27017`)

### Option A: Docker Compose

```bash
docker compose up --build -d
docker compose exec server npm run seed
```

Services started by `docker-compose.yml`:
- MongoDB 7: `localhost:27017` (`pulseops-mongo`)
- Express API: `http://localhost:5000` (`pulseops-server`)
- React Client: `http://localhost:5173` (`pulseops-client`)

### Option B: Local Development

1. Start MongoDB:
   ```bash
   docker compose up -d mongo
   ```
2. Configure environment files from examples:
   ```bash
   cp server/.env.example server/.env
   cp client/.env.example client/.env
   ```
   - `server/.env` variables: `NODE_ENV`, `PORT`, `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CLIENT_URL`
   - `client/.env` variable: `VITE_API_URL`
3. Install dependencies across root, `server`, and `client`:
   ```bash
   npm install
   npm --prefix server install
   npm --prefix client install
   ```
4. Seed demo data (idempotent — safe to run repeatedly):
   ```bash
   npm run seed
   ```
5. Start both API (`:5000`) and Vite dev server (`:5173`):
   ```bash
   npm run dev
   ```

### Demo Credentials (`server/src/scripts/seed.js`)

| Role | Email | Password | Permissions |
| --- | --- | --- | --- |
| `admin` | `admin@pulseops.dev` | `Password123!` | Full catalog (`POST`/`PATCH` services, `POST`/`PATCH`/`DELETE` runbooks) + incident triage |
| `responder` | `responder@pulseops.dev` | `Password123!` | Incident creation, simulation, triage transitions, timeline notes, assignment, read-only catalog |

---

## Testing & Verification

Run the full backend unit + integration test suite from the repository root:

```bash
npm run test:server
```

- **Latest observed run**: **12 test files, 45/45 tests passed** (`2.75s` via `vitest run`).
- **Isolated Test Database Guarantee**: `server/vitest.config.js` loads `server/tests/setup.js`, forcing `NODE_ENV=test` and `MONGODB_URI=mongodb://127.0.0.1/pulseops-test` before `env.js` initializes. Integration suites assert `databaseName === 'pulseops-test'` in `beforeAll` and clean up only their own test-scoped records, leaving the development database (`pulseops`) untouched.

**Suite Coverage**:
- `tests/auth.integration.test.js` (4): Live MongoDB + Supertest tests for registration, duplicate-email `409 CONFLICT`, login + invalid password `401`, and `/api/auth/me` with/without bearer token.
- `tests/incidents.integration.test.js` (4): Live MongoDB + Supertest tests for responder `403` on `/api/services`, P1 incident creation flipping service to `down`, `OPEN -> RESOLVED` `400 INVALID_STATE_TRANSITION`, blank `rootCause` `400`, resolution syncing service to `healthy`, reopening clearing `resolvedAt`/`resolutionMinutes`, malformed ID `400`, and `DELETE /api/runbooks/:id` unsetting `Incident.runbookId`.
- `tests/analytics.mongo.integration.test.js` (1): Live MongoDB aggregation test verifying `$facet` `mttr`, `byService`, and `recentIncidents` without `NaN` pollution.
- `tests/api.test.js` (7), `tests/incident.service.test.js` (17), `tests/runbook.service.test.js` (4), `tests/models.test.js` (2), `tests/analytics.service.test.js` (2), `tests/incident.analytics.repository.test.js` (1), `tests/incident.repository.test.js` (1), `tests/seed.test.js` (1), `tests/database-isolation.test.js` (1).

---

## Known Limitations & Trade-offs

- **In-memory rate limiting**: `express-rate-limit` on `/api/auth` uses the default in-memory store; horizontal multi-instance deployment would require a shared Redis store.
- **Stateless JWTs without revocation**: Access tokens expire via `JWT_EXPIRES_IN` (`7d`) with no server-side blocklist or refresh-token rotation.
- **Pull-based UI updates**: Dashboard metrics and the triage queue refresh on navigation and user actions rather than over WebSockets or Server-Sent Events (SSE).
- **Single-node MongoDB writes**: Incident state transitions and parent `Service.status` synchronization run sequentially rather than inside a replica-set multi-document transaction.

---

## Screenshots & Demo

| Screen | Capture |
| --- | --- |
| **Pre-Login SRE Showcase** (Split-hero auth, click-to-fill demo credentials & alert-routing topology) | ![Pre-Login SRE Showcase](docs/screenshots/00-login.png) |
| **Operations Overview** (`Simulate Alert`, `$facet` MTTR, Severity Matrix & Service Reliability) | ![Operations Overview](docs/screenshots/01-dashboard.png) |
| **Incidents Triage Queue & Slide-Over Drawer** (State transitions, linked runbook & timeline) | ![Incidents Triage Drawer](docs/screenshots/02-incident-drawer.png) |
| **Runbooks Explorer** (Service filter, `$text` search, severity scope & procedure) | ![Runbooks Explorer](docs/screenshots/03-runbooks-services.png) |
| **Backend Unit & MongoDB Integration Suite** (`npm run test:server` — 12 files, 45/45 passing) | ![Tests Passing](docs/screenshots/04-tests-passing.png) |

---

## AI Development Experience (Code0 / `frigga.code0`)

Code0 (`frigga.code0`) was used across the project lifecycle using Code Graph indexing on `main`, Planned Mode, and Copilot CLI / OpenRouter providers, paired with independent verification against live MongoDB and Express.

| Activity | AI Workflow & Output | Independent Verification & Changes | Outcome |
| --- | --- | --- | --- |
| **1. Phase 1 Backend Core & State Machine (`Planned Mode` + OpenRouter / Copilot)** | Explored `/server/src` and drafted `Runbook`, `Incident`, and state-machine APIs. | Caught 4 issues in the initial OpenRouter plan (missing `/api/services` routes, overly restrictive admin-only RBAC on incident triage, missing `repositories/` layer, wrong npm script names); audited the Copilot implementation against live MongoDB and caught dangling `Incident.runbookId` refs on runbook deletion plus unvalidated FK IDs — patched via `$unset` in `incident.repository.js` and repository existence checks. | Clean layered API with all 8 live workflow smoke checks passing. |
| **2. Phase 2 MongoDB `$facet` Analytics & Simulator (`Planned Mode` + Copilot)** | Generated the `$facet` MTTR pipeline, `POST /api/incidents/simulate`, and idempotent `seed.js`. | Although 35/35 mocked unit tests passed, live MongoDB 7 threw `HTTP 500` (`MongoServerError` code `40600`: `$facet` is not allowed inside `$facet`) from the `mttr` branch. Refactored into two top-level `$facet` branches (`mttrOverall`, `mttrBySeverity`), added `analytics.mongo.integration.test.js` against `pulseops-test`, and hand-verified MTTR math (`46.5` min overall; `P1: 52.5`, `P2: 40.5`). | Live aggregation endpoint returning accurate MTTR and zero-incident services. |
| **3. Phase 3 React SRE Frontend (`Code Graph` + Copilot)** | Built the API client modules, Dashboard with Simulate Alert, Incidents Triage Table + Drawer, Services, and Runbooks pages. | Cross-checked every frontend payload against live backend JSON responses, verified RBAC UI gating (`admin` vs `responder`), caught a pagination bug where changing filter dropdowns from page 2+ did not reset `pagination.page` to `1`, and revamped the UI into a cohesive SRE console (`Host Grotesk` + `JetBrains Mono`, split-hero login, top nav bar, hairline telemetry strip) verified in headless Chromium. | Clean Vite production build (`1.70s`) and verified end-to-end browser triage flow with zero console/page errors. |
| **4. Phase 4 Integration Test Planning (`Planned Mode` + Copilot)** | Authored and approved the isolated MongoDB/Supertest integration-test plan (`pulseops-backend-integration-tests.md`). | Hit the free organisation monthly Code0 tool allowance right at execution time; executed the approved plan directly (`auth.integration.test.js`, `incidents.integration.test.js`), verified zero mocked repositories, and confirmed dev DB (`pulseops`) document counts were unchanged before and after `npm run test:server`. | Full passing suite (`12` files, `45` tests) protecting all backend invariants. |

### CodeZero (`frigga.code0`) Product Observations & Suggestions

1. **Unbounded Retry Loop on `code0_plan_submit` (`MCP error -32602`)**: When OpenRouter auto-fell back from `NVIDIA: Nemotron 3.5 Super VL` to `NVIDIA: Nemotron 3 Ultra`, repeated schema validation failures (`expected array, received string at phases`) looped without a retry cap, consuming 40/50 daily free requests.
   - *Suggestion*: Add a 2–3 retry circuit breaker, return a minimal valid JSON example in the error payload, and gate automatic model fallback in Planned Mode to models verified for nested JSON tool schemas.
2. **Work-Item Lookup Desync**: `code0_plan_submit` failed with `No work item backend-core-phase1-20250923` immediately after `Started work` reported that exact work item open.
   - *Suggestion*: Pass the canonical work-item ID explicitly from the start-work tool rather than matching filename slugs.
3. **Silent Tool Revocation on Monthly Allowance Exhaustion (`code0_task_start` Deadlock)**: After approving the Phase 4 plan and clicking Run, CodeZero's orchestrator prompt required `code0_task_start`, while the Copilot session reported `code0_task_start` unavailable across repeated clicks before surfacing the monthly organisation tool-limit banner.
   - *Suggestion*: Check remaining tool allowance before dispatching Run prompts, show a visible usage meter in the sidebar, and exclude failed `-32602` retries from quota consumption.
4. **Local Harness Ecosystem (WSL2 Codex Sandbox & Antigravity Support)**: Codex's `bwrap` sandbox failed in WSL2 when `~/.aws` did not exist, and CodeZero currently detects only `claude`, `codex`, `copilot`, and `cursor-agent`.
   - *Suggestion*: Pre-check optional mount paths before invoking `bwrap` and consider a generic custom-CLI adapter or Antigravity provider hook.

### CodeZero Session Captures

| Capture | Observation |
| --- | --- |
| ![Phase 1 work-item check](docs/2.png) | Code0 Phase 1 work-item inspection (`work_id: 6b1c3f5964032c355052b856`) reporting runner checkout unavailable (`docs/2.png`) |
| ![Codex bwrap sandbox failure](docs/3.png) | Codex local `bwrap` sandbox error on WSL2 when `~/.aws` does not exist (`docs/3.png`) |
| ![code0_task_start deadlock](docs/7.png) | Phase 4 Run prompt requiring `code0_task_start` while the session reported it unavailable (`docs/7.png`) |
| ![Monthly tool allowance limit](docs/8.png) | Monthly organisation tool allowance banner surfaced after repeated `code0_task_start` retries (`docs/8.png`) |
