# Trainings · Sweet Home (MVP)

A mobile React/TypeScript PWA with FastAPI and SQLite. The original
`workout_plan.json` includes 19 exercises and 57 working sets.

## Working with an AI agent

[AGENTS.md](AGENTS.md) defines the agent rules. This is both a practical workout
application and a learning project: use meaningful names, explicit data flow,
and straightforward solutions. Code and configuration contain no explanatory
comments or docstrings; architectural explanations belong in English Markdown
documentation. Documentation, identifiers, filenames, CLI output, and developer
messages are English. Russian is reserved for application interface content and
tests of that content. Preserve user data and existing edits, keep documentation
current, and run `make check` before completing a task.

## Frontend structure

- `frontend/src/main.tsx` starts React and registers the service worker.
- `frontend/src/App.tsx` switches screens and connects hooks to the interface.
- `frontend/src/PlanEditor.tsx` assembles the plan editor from smaller components.
- `frontend/src/components/` contains plan, workout, history, editor, and catalog UI.
- `frontend/src/hooks/` manages plan loading, workout drafts, rest timers, the sync
  queue, editor state, catalog search, and custom exercise creation.
- `frontend/src/lib/` contains local storage, formatting, and plan operations.
- `frontend/src/types.ts` contains data contracts only. HTTP requests live in
  `lib/api.ts`, legacy plan normalization in `lib/plan.ts`, ID generation in
  `lib/identifiers.ts`, and set defaults/completion in `lib/workout.ts`.

The draft, timer, and sync queue live at application scope, so switching screens
or opening the editor does not reset them. Editor and catalog state lasts only
while those views are open.

## Backend structure

- `backend/main.py` defines HTTP routes and the database transaction boundary.
- `backend/models.py` defines request models and validation. The server assigns
  custom exercise IDs and provenance rather than trusting client-supplied values.
- `backend/store.py` initializes storage and manages immutable plan versions,
  workout persistence, and historical day snapshots.
- `backend/catalog.py` validates and imports local exercise snapshots. Imports are
  idempotent and validate the entire snapshot before writing. A one-time migration
  fills missing imported descriptions without overwriting existing text or history.
  Catalog search, filtering, and filter metadata also live in this module.
- `backend/llm.py` provides the optional AI boundary; core workflows make no
  external model calls.
- `backend/healthcheck.py` checks the plan API and database access for Docker.

Database access starts with `BEGIN IMMEDIATE` so migrations, plan activation, and
workout submissions serialize across worker processes. Old clients without a
plan version are validated against immutable version 1, preserving queued workouts
created before the editor was introduced.

Before the catalog transition changes an existing database, a separate read-only
SQLite connection creates a verified backup in the data directory's `backups/`
folder while the application holds the write reservation. Backup failure stops
initialization without changing data. The transition runs once in the transaction:
15 original exercises become imported entries and four remain custom exercises.
It creates a new active plan version while retaining all existing versions,
workout payloads, and snapshots. Fresh databases retain seed version 1 for legacy
clients and start with the migrated version 2. See
[the catalog transition notes](data/EXERCISE_CATALOG_SOURCE.md#original-exercise-transition)
for the reviewed mapping and backup recovery instructions.

## Reading the main workflows

Start with `App.tsx`: it composes the plan, history, and workout hooks, handles
screen transitions, and selects the content to render. The hooks stay mounted
while screens change, preserving drafts, the sync queue, and the rest timer.

For a workout, follow `useWorkoutSession` from `start` to `getSet`, `toggleSet`,
and `finish`. `getDefaultSet` selects the first matching historical set in the
existing history order, matching the exercise ID or its server-managed
`previousExerciseIds`; a missing weight falls back to the exercise target.
`collectCompletedSets` visits exercises and their planned set numbers in order,
includes completed sets only, and keeps an empty weight as `null`. The hook queues
the result through `useWorkoutHistory`, which removes each pending entry only
after a successful server response.

For plan editing, follow `usePlanEditor` through validation and the API request to
`update_plan` in `backend/main.py`. The route checks the current version;
`build_plan` and `build_day` resolve catalog entries and derive totals;
`insert_plan` writes the immutable result within the same transaction. The seed
file is never rewritten. History reads saved day snapshots, falling back to the
referenced plan version for legacy records.

The service worker separates shell installation, old-cache cleanup, background
cache writes, and network-first requests with a cache fallback. API requests bypass
the cache. A failed background cache write does not turn a successful network
response into a failed request. Catalog filter metadata is optional: if its request
fails, existing filters remain available while catalog search handles its own errors.

## Local setup

Requirements: Node.js 24 and Python 3.12.

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
cd frontend
npm ci
npm run build
cd ..
uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

Open http://localhost:8000. For development, run Uvicorn on port 8000 and
`npm run dev` from `frontend` in separate terminals.

## Docker

### Updating the home server from a Mac

From the repository root:

```bash
make deploy
```

The Mac needs Python 3, SSH, and rsync. The server needs Docker with Compose
supporting `up --wait`, rsync, and Docker access without sudo. The default SSH alias
is `beelink`. Recorded home deployment settings are `/home/aleh/trainings`, project
`trainings`, volume `trainings_trainings-data`, and http://192.168.2.65:8000.
See [home server deployment notes](docs/HOME_SERVER.md) for the original deployment
record; these settings do not confirm current server availability.

The server must be reachable over the home network or a configured VPN. Deployment
transfers current local files, including uncommitted changes; pushing to GitHub or
installing Node/Python on the server is unnecessary.

The destination directory and project name are discovered from the existing
`trainings` Compose container labels. Keeping the project name preserves the
existing history volume. If containers are ambiguous or labels are missing, specify
the existing directory and project:

```bash
make deploy DEPLOY_DIR=/home/aleh/trainings DEPLOY_PROJECT=trainings
```

Replace the example with the actual server values. `DEPLOY_DIR` must be an absolute
path containing ASCII letters, digits, `/`, `_`, `-`, or `.`, with no spaces. The
server directory must already contain `compose.yaml`. Use `DEPLOY_HOST=ssh-alias`
for another server. Containers launched with `docker run` and projects using a
different main Compose file require configuration review and data migration first.

Only backend/frontend source, three data JSON files, and Docker/launcher files are
updated. Deployment does not transfer or delete `.env`, SQLite databases, backups,
local dependencies, server-side `compose.yaml`, Compose overrides, or other server
files. This preserves the existing `192.168.2.65:8000:8000` port binding. Readiness
checks are built into the image and work with the existing Compose file.

The image is built before replacing the container and uses the Docker build cache.
Before replacing a running container, the SQLite backup API creates a consistent
copy in `backups/` within the same volume. This is not an external backup; old copies
are not removed automatically. Deployment never runs `down -v` or removes volumes.
It also compares storage mounts and stops if the new configuration points to a
different volume or directory. After startup, it waits for the plan API, including
database access and migrations. On failure it exits with an error and recent logs;
there is no automatic application or database rollback.

Use `make status` to inspect the server container and `make logs` to read its last
100 log lines.

### Running Docker locally

```bash
make up
```

The command creates `.env` from the example if needed, builds the image, and waits
for readiness. Open http://127.0.0.1:8000. If local Uvicorn already uses that port,
run `TRAININGS_PORT=8001 make up`. Docker uses a separate volume; it does not
automatically import a database from the local `data/` directory. Stop containers
while retaining the volume with `docker compose stop`.

The equivalent low-level first-start commands are:

```bash
cp .env.example .env
docker compose up -d --build --wait
```

The port listens on loopback by default. SQLite persists in the `trainings-data`
volume. Set `TRAININGS_PORT` in `.env` to override the default port of 8000. The
optional `LLM_BASE_URL`, `LLM_API_KEY`, and `LLM_MODEL` settings are unused by core
MVP workflows. For iPhone access, configure a private HTTPS reverse proxy and VPN such as
WireGuard, then use Safari's Share menu to add the app to the home screen. The MVP
has no user authentication: do not expose it directly to the internet. Restrict
access through the VPN/proxy, including the API.

## Available features

- Russian interface with the original 19 exercises selected. The plan editor
  supports arbitrary day names, adding/removing/reordering days and exercises,
  catalog replacement, set counts, repetition/rest ranges, weight, and per-side
  repetitions. A plan contains 1–14 days, up to 40 exercises and 100 sets per day.
- A local SQLite catalog contains 880 Free Exercise DB exercises and four custom
  seed exercises without exact imported equivalents. The original 19 selections
  now use 15 imported entries and those four custom entries. Search by Russian or
  English name, muscle, or equipment; filter and paginate
  results; create custom exercises with a name, muscles, technique, and image URL.
  Imported names and instructions are translated for the UI, with a fallback where
  the source has no instructions. Source, license, translation limitations, and
  reimport details are in [the catalog source notes](data/EXERCISE_CATALOG_SOURCE.md).
- Weight/repetition logging, completed-set tracking, a rest timer, and workout drafts.
- History, previous weights, JSON export, and a sync queue with idempotent writes.
- Offline shell caching through a service worker; localStorage stores the plan,
  draft, and queue. The first launch must be online: wait for loading, then reopen.
  External images work offline only if successfully loaded and cached; URLs may
  become unavailable. The OS may clear browser storage, so synchronize regularly.
- SQLite stores the catalog, plan versions, and completed workouts with day
  snapshots. Back up through the SQLite backup API or after stopping the service.
  The first API data access initializes tables and the catalog in one transaction
  without changing the source JSON or existing history payloads.

## Integrations and API behavior

- `GET /api/v1/integrations/ha/status` returns the next workout in the cycle and
  completed workout count. See `infrastructure/home-assistant.yaml` for a REST
  sensor example; replace its URL with a reachable private HTTPS address and merge
  it into the existing Home Assistant configuration. Notifications and geofences
  are not configured yet.
- `backend/llm.py` defines `LLMProvider` and a `DialProvider` for DIAL Core Chat
  Completions. The UI does not call it. Verify the URL, deployment, and key against
  an authorized endpoint before use. AI coaching, explicit data-transfer consent,
  and validated proposals are future work. Do not send personal or sensitive
  corporate data to an external model without permission.
- SQLite stores the active plan; `data/workout_plan.json` is the immutable seed.
  `GET/PUT /api/v1/plan` reads/saves the plan; `GET /api/v1/plans/{version}` returns
  an immutable version. PUT requires the current `version`, creates a new version
  atomically, and returns 409 on a concurrent update. Cancelling the editor does
  not change the plan; a custom exercise created separately remains in the catalog.
- `GET /api/v1/exercises?q=&muscle=&equipment=&offset=0&limit=40` searches the
  catalog; `GET /api/v1/exercises/filters` returns filters;
  `POST /api/v1/exercises` creates a custom exercise with a server-assigned ID.
- An active workout keeps `planVersion` and a day snapshot in its local draft.
  The server validates results against that version regardless of the current
  plan. Legacy queue entries without a version use version 1. History uses saved
  names. If the last completed day is removed, HA suggests the first day of the
  new cycle. Server-side active sessions, general plan import, IndexedDB,
  authentication, and analytics remain future work.

## Formatting and checks

Install development tools from the repository root:

```bash
python -m venv .venv
.venv/bin/python -m pip install -r requirements-dev.txt
npm --prefix frontend ci
```

Use `make format` for Prettier formatting and Ruff formatting/import sorting.
`make lint` checks lint and formatting without modifying files. `make check` runs
lint, formatting checks, the production build, backend tests, and deployment-script
tests, plus frontend unit tests. To select a different Python interpreter, use
`make check PYTHON=python`.
GitHub Actions runs the same command on pushes and pull requests.

Frontend commands are `npm test`, `npm run lint`, `npm run lint:fix`, `npm run format`,
`npm run format:check`, and `npm run check`, run from `frontend`. Oxlint checks
JavaScript, TypeScript, and React Hooks; warnings fail the check. It supports the
project's TypeScript 7 version. React Compiler checks `purity` and
`set-state-in-effect` are disabled because the compiler is not used and effects
synchronize the application with the browser and API.

Configuration lives in `frontend/.oxlintrc.json`, `frontend/.prettierrc.json`,
`.editorconfig`, and `pyproject.toml`: two spaces for frontend files, four for Python,
LF endings, and required braces in JavaScript/TypeScript. Formatters exclude data
and generated output. Prettier, Oxlint, and Ruff versions are pinned.

Frontend unit tests in `frontend/tests/workout.test.js` use Node's built-in test
runner and TypeScript type stripping, with no additional test framework. They cover
legacy plan normalization, existing plan preservation, previous-weight defaults,
completion payloads, exercise replacement, and API error messages. Run them with
`npm --prefix frontend test`.

To run the backend tests and frontend build separately:

```bash
python -m unittest discover -s backend
npm --prefix frontend run build
```

## Browser smoke tests

Install the `playwright` Python package, then install its browser with
`python -m playwright install chromium`. Each smoke script modifies plans or history
and must use its own empty disposable database, never a personal database. Start a
server with `TRAININGS_DATA` pointing to a fresh directory, then run the corresponding
script in another terminal. Set `TRAININGS_TEST_URL` to use a port other than 8000.

| Script | Example server command | Coverage |
| --- | --- | --- |
| `python tests/smoke.py` | `TRAININGS_DATA=/tmp/trainings-test uvicorn backend.main:app` | Offline reload, draft, completion, and synchronization; creates a demonstration workout. |
| `python tests/smoke_editor.py` | `TRAININGS_DATA=/tmp/trainings-editor-test uvicorn backend.main:app` | Replacement, custom exercise, day order, failed save/retry, restoring an old workout snapshot, history, and widths of 320/390/430px. |
| `python tests/smoke_workflows.py` | `TRAININGS_DATA=/tmp/trainings-workflows-test uvicorn backend.main:app` | Day disclosure after reordering, field retention, validation, catalog, cancellation, draft/timer restoration, history export, and mobile widths. |
| `python tests/smoke_catalog_transition.py` | `TRAININGS_DATA=/tmp/trainings-transition-test uvicorn backend.main:app` | Restore a legacy draft and queue, preserve historical snapshots and retries, and reuse legacy weights in the migrated plan. |

Use a new empty directory for each run; the paths above are examples, not directories
that the scripts automatically reset.
