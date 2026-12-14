# Trainings — Implementation Plan

**Last updated:** 2026-12-14\
**Baseline:** MVP commit `ab4a760` (local repository, not a verified production deployment).\
**Current milestone:** M1 — online mobile workout flow.\
**Next task:** TR-035 manual mobile layout review (API checks and desktop Chromium smoke scenarios passed on 2026-12-10); then resume TR-004–006. Real-device deployment acceptance follows in TR-016/TR-033.

## Agent workflow

This file is the canonical implementation tracker. Read it and AGENTS.md before modifying code.

Repository conventions: keep documentation, identifiers, filenames, CLI output,
and developer-facing messages in English. Russian is reserved for application UI
content and tests of that content. Do not add code comments or docstrings; explain
architecture in English Markdown documentation and keep code readable through
names, types, and structure.

1. Inspect the actual repository, current branch and uncommitted changes. Reconcile this plan with evidence; do not assume a checked box means a feature is production-ready.
2. Select the first unblocked task in the current milestone unless the user prioritizes otherwise. Work on one coherent task at a time; respect dependencies.
3. Set its status to IN_PROGRESS. Implement, test, and update this file in the same change.
4. Only set DONE and check the box after every acceptance criterion is verified; record tests, relevant files and commit if available. If validation is unavailable, use VERIFY or BLOCKED and explain why.
5. Never silently change scope, overwrite user edits, publish, deploy to a live server or transmit personal data without authorization. Never commit secrets, real workout histories or database backups.
6. At handoff report completed IDs, test results, open risks and next ID. Keep dates ISO 8601. Do not invent evidence or commit hashes.

Status: TODO = not started; IN_PROGRESS = underway; VERIFY = code present, acceptance incomplete; BLOCKED = external prerequisite; DONE = verified. Checkboxes represent DONE only.

## Product scope and architecture

Personal mobile-first PWA for Sweet Home: view and edit a training plan with arbitrary days, execute and log workouts, review history, persist active sessions on the home server, integrate Home Assistant, and use an optional AI coach. All user-facing content is Russian; English exercise names are internal search aliases only.

- React + TypeScript + Vite; native CSS currently; introduce libraries only when useful.
- FastAPI + Pydantic + SQLite; add migrations and repository boundaries as complexity grows.
- Current seed: data/initial_plan.json (19 exercises, 57 sets, 3 days). Preserve data/workout_plan.json as an unchanged archive; it is not used at runtime.
- Server is authoritative for sessions and timers. Retain existing localStorage drafts and recover/export them without data loss; full offline writes and IndexedDB outbox are deferred.
- Docker Compose, private HTTPS reverse proxy and VPN; no public unauthenticated service.
- HA Companion is the primary MVP notification channel via server-side NotificationProvider; HA is not the source of training truth. Core workouts remain usable when HA or AI is unavailable. HA add-on packaging is optional, not required.
- LLMProvider abstracts protocol; initial DIAL Core/OpenAI-compatible endpoint, later other providers. No paid dependency required for core features; external inference availability and cost depend on authorized endpoint.
- AI proposes changes only; user accepts explicitly. Store data locally; minimize and preview external context, never send health notes by default.

### Rest timer and notification architecture

React PWA → FastAPI → SQLite (active session, completed sets, timer deadline, notification jobs) → NotificationProvider → Home Assistant → iPhone / Apple Watch.

- Backend stores UTC deadlines, not a browser countdown; completing a set and creating its timer are atomic and idempotent. UI derives countdown from deadline and server time, refreshes after foreground/reload.
- Persist timer generation and notification job state; cancel/supersede on next set, extension, cancellation or session completion. Recover on restart; suppress obsolete jobs and avoid unbounded retries. External push delivery is best effort; exact-once delivery cannot be guaranteed.
- HA receives notifications through an allowlisted server-side service target; keep HA credentials out of the frontend. No LLM dependency for timers or reminders.
- User configures rest duration and notification target. Notification includes current exercise, next set and private PWA link. Optional actionable extension (+30 seconds) is validated against current timer generation.
- Standard remote push depends on internet and external delivery infrastructure; no paid subscription required. Access to PWA outside home uses private VPN/HTTPS.

## Milestones

| ID | Deliverable | Status |
|---|---|---|
| M0 | Initial runnable source and baseline tests | DONE |
| M1 | Online mobile workout flow | VERIFY |
| M2 | Canonical data, server sessions and rest timer | TODO |
| M3 | Private deployment and PWA installation | TODO |
| M4 | HA push notifications and real-device MVP acceptance | TODO |
| M6 | Analytics and release hardening (core analytics first) | TODO |
| M5 | Replaceable LLM and AI coach | TODO |

Execution order: M0 → M1 → M2 → M3 → M4 (MVP gate) → TR-027 → M5 → remaining M6. Milestone IDs are retained for existing references; TR-010–012 retain their original identities, with TR-010/011 deferred and TR-012 moved into M3. Deferred tasks do not block MVP or V1.

## M0 — Initial source

- [x] **TR-001** DONE — repository, AGENTS.md, README, React/FastAPI scaffold. Acceptance: tracked source, production build works. Evidence: baseline commit and successful TypeScript/Vite build.
- [x] **TR-002** DONE — preserve seed JSON; serve plan. Acceptance: API returns 3 days, 19 exercises, 57 sets. Evidence: backend/test_main.py baseline test passed.
- [x] **TR-003** DONE — SQLite history and idempotent workout submission. Acceptance: repeated identical PUT creates one record; conflicting payload returns 409 and invalid set returns 422. Evidence: backend/test_main.py baseline test passed.

## M1 — Mobile MVP

- [ ] **TR-004** VERIFY — plan/day navigation, exercise details, technique, source links. Depends: TR-002. Acceptance: all 19 cards accessible; reps and per-side flag correct; unavailable images show a clear fallback; no horizontal overflow at 320–430px.
- [ ] **TR-005** VERIFY — workout flow, weights/reps, previous values, rest timer, draft, history and JSON export. Depends: TR-003. Acceptance: start/resume/complete partial or full session; validation prevents invalid records; existing countdown and draft survive reload (server timer acceptance in TR-031); feedback and history preserved; export parses.
- [ ] **TR-006** TODO — E2E acceptance. Depends: TR-004, TR-005. Acceptance: Playwright verifies plan, workout, reload, validation and explicit server-unreachable state; no offline completion requirement. Actual iPhone Safari and installed PWA acceptance in TR-016. All three existing smoke scripts passed in desktop Chromium on 2026-12-10, using a separate empty test database for each run. Broader E2E acceptance remains open. Record actual results; do not mark iPhone verified using desktop emulation.
- [ ] **TR-007** TODO — polish mobile UX. Depends: TR-006. Acceptance: prominent start/resume, readable exercise cards and large tap targets; distinguish server reachability from network status; failed saves visible and retryable; accessible labels; plan and history usable one-handed.

## M2 — Canonical data, active sessions and server timer

- [x] **TR-039** DONE — removed the ID map and backend/frontend conversion modules, legacy plan/storage normalization, missing-version defaults, snapshot reconstruction, and compatibility tests. Fresh databases load data/initial_plan.json directly at version 1 with 15 imported and four custom selections; original workout targets and archived source JSON remain unchanged. Current workouts require explicit planVersion and complete snapshots, and obsolete IDs or missing versions are rejected without changing saved history. make check passed: 10 backend, 10 deployment, and 9 frontend tests. All three current-format browser smoke scripts passed with separate disposable databases. Existing databases and backups were not modified by this cleanup; server maintenance and deployment subsequently completed under TR-037 on 2026-12-14.

- [x] **TR-038** DONE — removed the one-off ID maintenance command and its tests from the application, plus obsolete schema and catalog-description migrations. Kept only direct current-schema initialization and the shared legacy-ID compatibility map for seeds, cached browser state, and API submissions. Added an API regression for old/new-ID retries and retained historical snapshot fallback coverage. make check passed: 11 backend, 10 deployment, and 14 frontend tests. The workflow and saved-draft browser smoke scripts passed with separate disposable databases. The server command and its six verified checks were retained only outside application packaging and deployment until TR-037 completed. No database or live-server changes in this cleanup. The input compatibility retained here is subsequently removed under TR-039.

- [x] **TR-037** DONE — normalized exercise references in saved plans, workout sets, and snapshots; removed previousExerciseIds and supplied explicit plan versions and complete snapshots for historical records. Preserved all workout results, dates, historical names, plan targets, catalog search terms, and plan version numbers. Local validation and user acceptance preceded the authorized home-server update on 2026-12-14. Created and verified a server backup before changes and an immediate backup with writers stopped; copied both to the Mac and retained the old application image. Built and verified the new image before stopping the old service, updated the database atomically outside the application, and compared every record against the immediate backup. Deployed with the existing Compose project, named volume, environment, and LAN port binding preserved. Container healthy; plan, saved versions, history, catalog filters, HA status, and frontend asset verified over HTTP. Server UI showed complete history with no pending submissions. make check passed: 10 backend, 10 deployment, 9 frontend tests. The final application has no legacy-ID or old-format compatibility, as required by TR-039.

- [x] **TR-036** DONE — replaced 15 original catalog duplicates with reviewed imported entries; retained machine lateral raise, machine glute drive, seated chest-supported row, and seated hammer curl as custom exercises. Preserved all plan targets, earlier plan versions, workout payloads and snapshots. Server-managed historical IDs retain previous-weight defaults across plan edits and reimport. Existing databases receive a verified SQLite backup before initialization writes; backup failures, missing targets, and duplicate day exercises roll back without changing data. Evidence: make check passed (18 backend, 10 deployment, 13 frontend tests); all four browser smoke scripts passed with separate disposable databases, including legacy draft/queue restoration and weights across exercise IDs. Local and authorized home-server migration completed to plan version 2 after backups. Compared each live database against its pre-migration backup: old plan payloads, workout rows, and every plan target preserved. Server readiness and API checks passed. Server backup also copied to the Mac outside the Docker volume. Seed and translation snapshots unchanged.
- [ ] **TR-035** VERIFY — editable plan and local exercise catalog. User priority. Implemented: preserve the 19 selected seed exercises; arbitrary Russian day names with stable IDs; add/remove/reorder days and exercises; replace an exercise; edit set/repetition/rest targets; search/filter/page a local catalog of 880 imported + 19 original exercises; create custom exercises; persist immutable plan versions; reject stale updates atomically; preserve historical and in-progress workout snapshots, including legacy queues. All 880 imported names translated to Russian; original English names are search-only. Imported Russian technique descriptions are included; entries without source instructions use a localized fallback. Source/license and idempotent import documented in data/EXERCISE_CATALOG_SOURCE.md. Evidence: 8 backend tests, production build, source JSON unchanged, local SQLite has 899 exercises/version 1. Initial browser execution was blocked by sandbox permissions. On 2026-12-10, tests/smoke.py, tests/smoke_editor.py, and tests/smoke_workflows.py all passed in desktop Chromium with isolated databases, including 320/390/430px overflow checks. Remaining: manual mobile layout review; actual iPhone acceptance is tracked separately.
- [ ] **TR-008** VERIFY — canonical plan schema and validation/import. Depends: TR-002. Acceptance: versioned JSON format; preview and validate import; reject invalid/duplicate IDs, invalid ranges, inconsistent set counts; atomic activation; preserve original seed and prior plans. TR-035 provides validated editor activation, derived totals, unique IDs and immutable versions. General JSON import/preview remains TODO.
- [ ] **TR-009** VERIFY — persistent plan versions and workout snapshots. Depends: TR-008. Acceptance: workouts reference immutable plan version; old sessions remain readable when exercises change; migrate existing SQLite safely; test rollback and restore. Implemented under TR-035: legacy table migration without modifying original history payloads, immutable versions, server-validated day snapshots, versioned local drafts, idempotent legacy retries, concurrent plan activation conflict and invalid-update rollback tests. Full backup/restore acceptance remains TODO.
- [ ] **TR-030** TODO — authoritative active sessions and set log. Depends: TR-005, TR-009. Acceptance: create/resume active session from another device or after browser restart; persist each set with stable operation ID; duplicate/concurrent submissions do not duplicate sets; complete or cancel explicitly; preserve existing drafts via documented recovery/import; UI never reports unsaved data as saved.
- [ ] **TR-031** TODO — persistent server rest timer. Depends: TR-030. Acceptance: set completion atomically creates configurable rest deadline; start/extend/cancel/finish endpoints are idempotent and version-checked; countdown restores after reload and phone lock; restart recovers pending deadlines; superseded/cancelled timers never generate fresh alerts; fake-clock tests cover expiration, restart, duplicate submission, concurrent updates and stale events; durable notification job created at expiry without needing HA or LLM.

## M3 — Deployment

- [ ] **TR-012** TODO — online PWA installation and safe updates. Depends: TR-005. Acceptance: valid manifest/icons, installable on iPhone via HTTPS; service worker does not cache private API responses or mask server failures; updates do not lose saved sessions or existing drafts; no full offline workout or IndexedDB requirement.
- [ ] **TR-013** VERIFY — Docker packaging. Depends: TR-003. Acceptance: clean docker compose build/up; health endpoint; persistent volume survives restart; logs and graceful shutdown; smoke test from clean checkout. Docker files exist; runtime not yet verified.
- [ ] **TR-014** TODO — access control and HTTPS. Depends: TR-013. Acceptance: private access via existing VPN or WireGuard; trusted TLS on iPhone; authenticated API and UI (or documented trusted proxy boundary); CSRF protections where applicable; deny unauthorized calls; no secrets in frontend or Git.
- [ ] **TR-015** TODO — backup and recovery. Depends: TR-009, TR-013. Acceptance: consistent SQLite backup including media/config as appropriate; retention and restore instructions; tested restore to disposable environment; no personal backup in repository.
- [ ] **TR-016** TODO — deploy and accept on home server. Depends: TR-012, TR-014, TR-015, TR-031. Acceptance: user-authorized deployment; access via private HTTPS inside/outside LAN; install on iPhone; verify Safari and installed PWA plan, set logging, resume and timer across lock/reload; confirm backup and rollback, verify health.

## M4 — Home Assistant notifications (MVP gate)

- [ ] **TR-032** TODO — replaceable NotificationProvider and HA implementation. Depends: TR-031. Acceptance: provider-neutral notification payload, Mock/Disabled and HomeAssistant implementations selectable by configuration; server-side HA URL/token and allowlisted notify.mobile_app target; bounded timeouts/retries, durable job processing, auditable outcome without secrets; expiry notification includes exercise, next set and configured PWA URL; stale jobs suppressed; mock tests for unavailable HA, retries and cancellation; workout flow unaffected by failure. Web Push provider optional later.
- [ ] **TR-033** TODO — real-device rest notifications. Depends: TR-016, TR-032. Acceptance: confirm actual HA Companion registration and authorized test on iPhone outside LAN; complete set, lock phone, receive alert without open PWA; repeat with PWA closed and backend restart during rest; verify cancellation/extension and no obsolete alerts; test tap opens correct session via private URL; verify Apple Watch mirroring when configured, record Focus/delivery limitations and observed latency. Do not mark DONE from mock tests alone.
- [ ] **TR-034** TODO — actionable notification extension (post-MVP enhancement). Depends: TR-033. Acceptance: authenticated HA callback for +30 seconds, validates session and timer generation, rejects duplicate/stale actions, schedules updated deadline; test device support; UI extension always works independently.


- [ ] **TR-017** VERIFY — status API and REST sensor example. Depends: TR-003. Acceptance: read-only scoped access; verify actual HA installation receives next workout and status; unavailable endpoint handled safely. Existing sample infrastructure/home-assistant.yaml and /api/v1/integrations/ha/status.
- [ ] **TR-018** TODO — scheduling and metrics. Depends: TR-017, TR-009. Acceptance: configurable workout days and next-day logic; timezone Europe/Minsk by default; last workout, weekly count/target, scheduled today, active status if supported; metrics reflect committed server data.
- [ ] **TR-019** TODO — scheduled workout reminders. Depends: TR-016, TR-018, TR-032. Acceptance: configurable morning reminder with private HTTPS link; gym arrival/geofence deferred; suppress duplicates and reminders after completion; verify actual iPhone delivery. Avoid exposing location or workout details unnecessarily.
- [ ] **TR-020** TODO — HA dashboard and completion events. Depends: TR-018. Acceptance: read-only cards and deep link to PWA; local authenticated event/webhook, idempotent completion; HA downtime doesn't block workout. Optional NFC/Shortcuts documented separately.

## M5 — AI coach (after core analytics TR-027)

- [ ] **TR-021** VERIFY — provider boundary and mock. Depends: TR-003. Acceptance: provider-neutral request/response types (messages, tools, structured results, usage/errors); mock provider testable without network; configuration selects provider; no dependency from domain to DIAL. Current backend/llm.py is a minimal Protocol + DialProvider only.
- [ ] **TR-022** TODO — DIAL integration contract. Depends: TR-021. Acceptance: user supplies authorized URL, deployment and key (server-side only); verify actual Chat Completions or Responses endpoint and capabilities; adapter normalizes error/tool response; timeout, bounded retries, no secret logging; mock contract tests and authorized live smoke test. Reference: https://github.com/epam/ai-dial-adapter-openai ; do not assume standalone adapter URL equals DIAL Core.
- [ ] **TR-023** TODO — context and read tools. Depends: TR-009, TR-021, TR-027. Acceptance: profile, active plan, recent history and deterministic progress metrics from repositories; allowlisted tools with typed arguments and bounded queries; minimal data, explicit consent before external transfer; no arbitrary SQL or network tools.
- [ ] **TR-024** TODO — coach and proposal lifecycle. Depends: TR-022, TR-023. Acceptance: user asks questions and analyzes recent workouts; validated proposal with rationale and base plan version; preview diff; accept/reject explicitly; stale proposal returns conflict; acceptance creates new version atomically; failure leaves active plan untouched. No automatic medical or load decisions.
- [ ] **TR-025** TODO — AI evaluations. Depends: TR-024. Acceptance: test tool sequence, invalid arguments, prompt injection, impossible exercise IDs, missing history, malformed output, unavailable provider, excessive calls and sensitive-data leakage; verify proposal cannot mutate active plan without approval.
- [ ] **TR-026** TODO — provider substitution. Depends: TR-021, TR-025. Acceptance: swap DIAL for mock or second compatible provider via configuration, same application contract and UI; unsupported capabilities reported; core app functional with AI disabled. Optional Ollama later, no required recurring cost.

## M6 — Analytics and release (TR-027 before M5)

- [ ] **TR-027** TODO — history analytics. Depends: TR-009. Acceptance: per-exercise load/reps trends, session counts, volume with consistent units; correct missing weights and partial sessions; calculations deterministic, tested independently from LLM.
- [ ] **TR-028** TODO — reports. Depends: TR-027, TR-024. Acceptance: weekly report from canonical data; manual generation and optional HA notification; local results persist; duplicate jobs suppressed; external inference opt-in.
- [ ] **TR-029** TODO — CI and release gate. Depends: required M1–M5 tasks, TR-027; excludes deferred tasks. Acceptance: reproducible install/build/test in GitHub CI; backend tests, frontend typecheck, E2E, migration and restore test; no credentials; documented deployment/rollback; review remaining risks. Do not create/push remote without authorization.

## Definition of done

Every task: acceptance criteria met, tests executed and results recorded, docs/config updated when necessary, no unrelated changes, no secrets or personal data exposed. Mark unavailable checks as VERIFY/BLOCKED, not DONE. MVP requires TR-004–009, TR-012–016, TR-017–019 and TR-030–033 verified, including real iPhone PWA access, persisted active sessions, private deployment, backup restore, rest notifications with locked phone and scheduled reminders. TR-020 and TR-034 are enhancements, not MVP blockers. V1 additionally requires core analytics, provider-independent AI flow with explicit proposal approval, and release checks. Full offline operation is not an acceptance requirement.

## Verification commands

From repository root:
```bash
python -m unittest discover -s backend
cd frontend && npm ci && npm run build
```
For browser E2E, see README.md and tests/smoke.py. Run with an isolated database/server.

## Progress log

| Date | Task | Evidence / result |
|---|---|---|
| 2026-12-08 | TR-001–003 | Baseline ab4a760; build passed; backend test passed; seed preserved. |
| 2026-12-08 | TR-004–006 | UI and smoke script exist; browser launch failed because Chromium executable unavailable; download blocked. No mobile acceptance. |
| 2026-12-08 | TR-013, TR-017, TR-021 | Docker, HA sample/status endpoint and minimal DIAL provider created; live integrations unverified. |
| 2026-12-09 | Roadmap | Reconciled with local baseline README and Git; all remaining acceptance work tracked. |
| 2026-12-09 | Roadmap revision | Retained standalone PWA; prioritized persistent server timers and HA Companion notifications; deferred full offline work. Planning only: no new implementation or test results claimed. |
| 2026-12-09 | Git setup | Initialized main and configured https://github.com/SOjuD/gym-app.git as origin with user authorization. Expanded Git/Docker exclusions for local environments, secrets, databases, backups and generated files. npm run build and backend unittest passed; publication candidates checked for credential patterns. |
| 2026-12-09 | TR-035; parts of TR-008/009 | Added plan editor, local Russian catalog (880 + 19), custom exercises, atomic versions and workout snapshots. npm run build passed; .venv/bin/python -m unittest discover -s backend: 8 passed. Source plan unchanged; local catalog imported (899 records), version 1 retained. Browser acceptance blocked by sandbox: localhost bind operation not permitted; installed Chromium launch failed with bootstrap_check_in permission denied. Smoke script added, not claimed as passed. |
| 2026-12-10 | Repository conventions | Updated agent rules for comment-free code and English documentation, filenames, CLI output, CI labels, and developer messages. Removed code/config comments and docstrings; moved Vite type configuration to tsconfig.json. Preserved Russian application interface content and seed data. make check passed: lint, formatting, production build, 9 backend tests, and 10 deployment-script tests. CLI help and shell syntax checks passed; no live deployment or browser acceptance performed. |
| 2026-12-10 | Readability refactor | Separated HTTP routes, catalog operations, and persistence; extracted frontend API/normalization/workout helpers; clarified names, screen selection, and service-worker flow without code comments. make check passed: lint, formatting, build, 11 backend tests, 10 deployment-script tests, and 11 frontend checks (8 top-level tests plus 3 subtests). All three browser smoke scripts passed before and after refactoring with separate disposable databases. Compared 42 baseline API responses, including OpenAPI, catalog, plan versions, history, validation, and idempotent retries: identical status codes and complete JSON bodies. Seed/catalog files, deployment scripts, infrastructure, and container configuration unchanged. No live deployment or actual iPhone acceptance. |
| 2026-12-10 | TR-036 | Catalog transition and historical weight aliases implemented, tested, and applied locally and on the authorized home server after verified backups. Catalog now contains 880 imported and four custom seed exercises; the 19 selected exercises and all workout targets remain. Earlier plans and workout rows compared unchanged against backups. make check and all four isolated browser smoke scripts passed; server container healthy and API verified. Actual iPhone acceptance remains separate. |
| 2026-12-14 | TR-037 | Replaced stored legacy IDs locally, removed previousExerciseIds and runtime catalog-transition/backup hooks, and added an explicit backed-up maintenance command. Retained a shared ID map only for seed creation and compatibility at API/browser-storage boundaries. The one-off maintenance command was subsequently moved out of the application into ignored data/backups/maintenance/. Plan versions, historical display content, targets, dates, and results preserved; checks and all four isolated browser smoke scripts passed. Server work awaits the configured SSH agent; no live server changes performed. |
| 2026-12-14 | TR-038 | Removed completed migration tooling and its tests from the application, schema ALTER logic, and automatic catalog-description backfill. Preserved current-schema initialization, historical snapshot fallback, queued retries, and cached-draft compatibility. make check, two isolated browser smoke scripts, and the archived server maintenance checks passed. No database writes or server deployment. |
| 2026-12-14 | TR-039 | Removed all runtime old-ID and old-format compatibility, added a direct current initial-plan snapshot, and made versions/snapshots required. Original JSON archives and existing databases/backups unchanged. make check and all three isolated current-format browser smoke scripts passed. No server deployment; complete server data maintenance before deploying the strict current-format release. |
| 2026-12-14 | TR-037 server deployment | User accepted the local server-data preview and authorized deployment. Verified server backups were created before changes and immediately before the atomic database update with application writers stopped; both copied to the Mac. Previous image retained for rollback. Compared all plans, catalog records, workout payloads and snapshots against the immediate backup: only intended exercise references, alias removal, explicit versions and missing snapshots changed. Deployed the locally verified current-format release, preserving Compose project, data mount and network binding. Container healthy; HTTP API, served frontend bundle hash and server history UI verified. make check passed. |

## Deferred / out of scope

- [ ] **TR-010** TODO (DEFERRED) — IndexedDB migration and durable outbox. Depends: TR-005. Acceptance: migrate cached localStorage records without loss; transactional draft/outbox writes; unique operation IDs; retry/backoff; conflict surfaced; no duplicates after repeated sync or concurrent tabs; manual retry and pending indicators.
- [ ] **TR-011** TODO (DEFERRED) — offline media. Depends: TR-008. Acceptance: retain original source attribution; download only permitted assets to local storage, validate MIME/size and failures; no arbitrary server-side URL fetching; offline-ready status lists missing photos; fallback technique available.

Optional: Web Push provider, HA Add-on packaging, geofence, expanded voice/NFC automations.


Native iOS/Watch app, multi-user access, MCP, A2A, multi-agent orchestration, vector DB/RAG, HACS custom integration, paid fitness subscriptions. Reconsider only via user-approved roadmap update.
