# Home server deployment record

These are the initial Trainings MVP deployment settings from 2026-12-08,
reconstructed from deployment history. The latest user-authorized update was
completed on 2026-12-14 after local preview acceptance. The existing Compose
project, data volume, environment and LAN port binding were preserved. The
container is healthy and the plan/history APIs and browser UI were verified.

## Current-format deployment — 2026-12-14

The server now runs the same frontend build verified in the local preview. The
application contains no old-ID mappings, runtime migrations, missing-version
defaults, or old-format recovery. Existing plan version numbers were retained;
`/app/data/initial_plan.json` is used only when creating a fresh database.

Before transferring source, a consistent SQLite backup was verified and copied
to the Mac. The previous application image was retained as
`trainings-before-current-format:20261214T183140Z`. The new image was built and
verified with disposable storage while the old service remained available.

The old service was then stopped. A separate maintenance container created and
verified the immediate pre-update backup at
`/var/lib/trainings/backups/canonical-exercise-ids-20261214T183448517071Z.sqlite3`
before applying the atomic data update. That backup was also copied to the Mac
under ignored `data/backups/server-update-20261214T183140Z/`. One-off tools were
not added to the application or deployed image.

All saved plans, workouts, snapshots and catalog entries were compared against
the immediate backup. Historical names, targets, weights, repetitions, dates,
feedback and plan version numbers were preserved. Only intended exercise IDs,
removed alias fields, explicit workout versions and missing snapshots changed.

The new container passed readiness checks. The plan, saved version, history,
catalog-filter and HA APIs returned HTTP 200, the served JavaScript hash matched
the verified local build, and the browser displayed complete history with no
pending submissions. This does not establish authentication/HTTPS or real iPhone
acceptance beyond the existing private LAN setup.

For rollback, stop application writers, retain the current database, restore the
verified immediate backup, and use the retained old image together with that
backup. Do not run the old image against a database whose identity format has
changed without restoring the matching backup.

## Catalog transition verification

Verified SQLite backups were created before changing the local and server
databases. The server's immediate pre-migration backup remains in the data
volume's `backups/catalog-transition-<UTC timestamp>.sqlite3` and was also copied
to the Mac's ignored `data/backups/` directory. Active plan version 2 uses 15
imported exercises and four unmatched custom variants. Previous plan payloads,
completed workout rows, and all plan targets were compared against the backup
and preserved. See [the catalog notes](../data/EXERCISE_CATALOG_SOURCE.md#selected-exercises)
for the current catalog and data-format requirements. This verification does not establish
HTTPS/authentication configuration or actual iPhone acceptance.

## Connection and location

| Setting | Value |
| --- | --- |
| Server name | `sweet-home-server` |
| SSH alias | `beelink` |
| IP address | `192.168.2.65` |
| SSH user and port | `aleh`, `22` |
| Authentication | SSH key |
| Project directory | `/home/aleh/trainings` |
| Runtime environment | Linux, Docker, and Docker Compose |
| Compose version at deployment | `v5.1.4` |
| Application URL | `http://192.168.2.65:8000` |
| Source repository | [SOjuD/gym-app](https://github.com/SOjuD/gym-app) |

With the configured alias, connect using:

```bash
ssh beelink
```

Without the alias, use an authorized SSH key:

```bash
ssh aleh@192.168.2.65
```

## Container and build

| Setting | Value |
| --- | --- |
| Compose project | `trainings` |
| Compose service | `trainings` |
| Container | `trainings-trainings-1` |
| Application image | `trainings-trainings` |
| Restart policy | `unless-stopped` |
| Port binding | `192.168.2.65:8000:8000` |
| Frontend build image | `node:24-alpine` |
| Backend image | `python:3.12-slim` |

The multi-stage Dockerfile builds the frontend with `npm ci` and `npm run build`
and installs Python dependencies from `backend/requirements.txt`. FastAPI serves
the built frontend; there is no separate frontend container. Base images use tags,
so later builds may use updated image versions.

Container startup command:

```bash
uvicorn backend.main:app --host 0.0.0.0 --port 8000
```

## Original server Compose configuration

At the initial deployment, `/home/aleh/trainings/compose.yaml` contained:

```yaml
services:
  trainings:
    build: .
    ports:
      - "192.168.2.65:8000:8000"
    volumes:
      - trainings-data:/var/lib/trainings
    env_file:
      - .env
    restart: unless-stopped

volumes:
  trainings-data:
```

The source originally used `127.0.0.1:8000:8000`; the server changed it to
`192.168.2.65:8000:8000` for LAN access. The current deployment script preserves the
server Compose file and its binding. For a manual source transfer, verify the
binding before restarting. The initial deployment used HTTP without application
authentication; public access requires authentication and HTTPS.

## Data and environment

| Setting | Value |
| --- | --- |
| Container environment | `TRAININGS_DATA=/var/lib/trainings` |
| Container SQLite path | `/var/lib/trainings/trainings.sqlite3` |
| Docker volume | `trainings_trainings-data` |
| Volume path at initial deployment | `/var/lib/docker/volumes/trainings_trainings-data/_data` |
| Container seed plan | `/app/data/workout_plan.json` |
| Server environment file | `/home/aleh/trainings/.env` |

The server `.env` was created from `.env.example`. `LLM_BASE_URL`, `LLM_API_KEY`,
and `LLM_MODEL` were empty and were not needed by the MVP. `TRAININGS_DATA` is set
in the Dockerfile. Preserve the existing server `.env` during updates.

## Redeployment

The initial source transfer used an archive over SSH, without `git clone` on the
server. Do not assume that the deployment directory contains a Git repository or
supports `git pull`. The local GitHub remote was configured later.

For the current update workflow, run `make deploy` locally as described in
[README.md](../README.md#updating-the-home-server-from-a-mac). It transfers source,
preserves server configuration and data, builds, backs up the running database,
and waits for readiness.

For a manual update, first transfer current source to `/home/aleh/trainings`.
Exclude the local SQLite database, `.venv`, `node_modules`, build directories, and
local secrets. Preserve the server `.env` and check `compose.yaml` port bindings.

The original manual commands after source transfer were:

```bash
ssh beelink
cd /home/aleh/trainings

docker compose config --quiet
docker compose up -d --build

docker compose ps
docker compose logs --tail=100 trainings
curl -fsS http://192.168.2.65:8000/api/v1/health
```

Expected health response:

```json
{"status":"ok"}
```

With the same Compose project and storage configuration, `docker compose up -d --build`
preserves the workout volume. A normal update does not require deleting the volume;
`docker compose down -v` deletes this project's volume data.

## Initial verification

- The Docker image built successfully and the container started.
- `npm run build` completed successfully.
- `python -m unittest discover -s backend` passed locally and inside the container.
- The home page, JavaScript/CSS, and plan/history/health APIs returned HTTP 200
  at the server address.
- The `192.168.2.65` port binding, `unless-stopped` policy, and persistent Docker
  volume mount were confirmed.

These are initial deployment results, not evidence of current availability,
HTTPS configuration, or iPhone acceptance.
