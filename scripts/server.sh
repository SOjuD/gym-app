#!/bin/sh
set -eu

cd "$(dirname "$0")/.."

if [ "$#" -gt 0 ]; then
  export COMPOSE_PROJECT_NAME="$1"
fi

docker info >/dev/null
docker compose version >/dev/null

if [ ! -e .env ]; then
  (umask 077; cp .env.example .env)
fi

docker compose config --quiet
docker compose build

container=$(docker compose ps --status running -q trainings)
if [ -n "$container" ]; then
  echo "Backing up SQLite before the update…"
  docker compose exec -T trainings python - <<'PY'
import os
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

data = Path(os.environ.get("TRAININGS_DATA", "/var/lib/trainings"))
source = data / "trainings.sqlite3"
if source.exists():
    directory = data / "backups"
    directory.mkdir(exist_ok=True)
    target = directory / (datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ") + ".sqlite3")
    with sqlite3.connect(source) as current, sqlite3.connect(target) as backup:
        current.backup(backup)
    print(f"Backup: {target}")
PY
fi

if ! docker compose up -d --wait --wait-timeout 120; then
  docker compose ps
  docker compose logs --tail=80 trainings
  echo "Application readiness check failed. Review the logs above." >&2
  exit 1
fi

docker compose ps
echo "Application ready. Server address: $(docker compose port trainings 8000)"
