import json
import sqlite3
from contextlib import closing
from copy import deepcopy
from datetime import datetime, timezone
from pathlib import Path
from sqlite3 import Connection

from backend.catalog import (
    CATALOG_TRANSITION_KEY,
    encode,
    fill_catalog_techniques,
    import_catalog,
    insert_exercise,
    replace_original_exercises,
)
from backend.models import DayInput, PlanInput, Workout

ROOT = Path(__file__).resolve().parents[1]
INITIAL_PLAN_VERSION = 1
EXERCISE_TARGET_FIELDS = {"sets", "reps", "restSeconds", "weightKg", "order"}
INITIAL_DAY_NAMES = {"PUSH": "Грудь и плечи", "PULL": "Спина", "LEGS": "Ноги"}


def backup_before_catalog_transition(connection: Connection, database_path: Path) -> Path | None:
    tables = {
        row[0] for row in connection.execute("SELECT name FROM sqlite_master WHERE type='table'")
    }
    if not tables:
        return None
    if "metadata" in tables:
        migrated = connection.execute(
            "SELECT 1 FROM metadata WHERE key=?", (CATALOG_TRANSITION_KEY,)
        ).fetchone()
        if migrated:
            return None

    backup_directory = database_path.parent / "backups"
    backup_directory.mkdir(mode=0o700, exist_ok=True)
    timestamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
    backup_path = backup_directory / f"catalog-transition-{timestamp}.sqlite3"
    backup_path.touch(mode=0o600, exist_ok=False)
    source_uri = database_path.resolve().as_uri() + "?mode=ro"
    try:
        with (
            closing(sqlite3.connect(source_uri, uri=True)) as source,
            closing(sqlite3.connect(backup_path)) as backup,
        ):
            source.backup(backup)
            if backup.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
                raise ValueError("Catalog migration backup failed its integrity check")
    except Exception:
        backup_path.unlink()
        raise
    return backup_path


def seed_plan() -> dict:
    plan = json.loads((ROOT / "data/workout_plan.json").read_text())
    plan["version"] = INITIAL_PLAN_VERSION
    plan["schemaVersion"] = "2.0"
    plan["name"] = "Грудь и плечи / Спина / Ноги"
    for day in plan["days"]:
        day.update(id=day["type"], name=INITIAL_DAY_NAMES[day["type"]])
        for exercise in day["exercises"]:
            exercise["name"] = exercise["name"].replace(" Glute Drive", "")
    return plan


def create_tables(connection: Connection) -> None:
    connection.execute(
        "CREATE TABLE IF NOT EXISTS workouts (id TEXT PRIMARY KEY, completed_at TEXT NOT NULL, payload TEXT NOT NULL)"
    )
    workout_columns = {column[1] for column in connection.execute("PRAGMA table_info(workouts)")}
    if "day_snapshot" not in workout_columns:
        connection.execute("ALTER TABLE workouts ADD COLUMN day_snapshot TEXT")
    connection.execute(
        "CREATE TABLE IF NOT EXISTS plan_versions (version INTEGER PRIMARY KEY, payload TEXT NOT NULL)"
    )
    connection.execute(
        "CREATE TABLE IF NOT EXISTS exercises (id TEXT PRIMARY KEY, payload TEXT NOT NULL, search TEXT NOT NULL)"
    )
    connection.execute(
        "CREATE TABLE IF NOT EXISTS metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL)"
    )


def seed_initial_plan(connection: Connection) -> None:
    if connection.execute("SELECT 1 FROM plan_versions LIMIT 1").fetchone():
        return

    initial_plan = seed_plan()
    insert_plan(connection, initial_plan)
    for day in initial_plan["days"]:
        for exercise in day["exercises"]:
            catalog_entry = {
                field: value
                for field, value in exercise.items()
                if field not in EXERCISE_TARGET_FIELDS
            }
            insert_exercise(connection, {**catalog_entry, "source": "original-plan"})


def initialize(connection: Connection) -> None:
    create_tables(connection)
    seed_initial_plan(connection)

    catalog_imported = connection.execute(
        "SELECT 1 FROM metadata WHERE key='catalog-v1'"
    ).fetchone()
    if not catalog_imported:
        import_catalog(connection, ROOT / "data/exercise_catalog.json")
        connection.execute("INSERT INTO metadata VALUES ('catalog-v1', 'imported')")

    techniques_filled = connection.execute(
        "SELECT 1 FROM metadata WHERE key='catalog-ru-technique-v1'"
    ).fetchone()
    if not techniques_filled:
        fill_catalog_techniques(connection)
        connection.execute("INSERT INTO metadata VALUES ('catalog-ru-technique-v1', 'imported')")

    migrate_original_catalog(connection)


def migrate_original_catalog(connection: Connection) -> None:
    migrated = connection.execute(
        "SELECT 1 FROM metadata WHERE key=?", (CATALOG_TRANSITION_KEY,)
    ).fetchone()
    if migrated:
        return

    replacements = replace_original_exercises(connection)
    replacements_by_id = {exercise["id"]: exercise for exercise in replacements.values()}
    current_plan = get_plan(connection)
    updated_plan = deepcopy(current_plan)
    for day in updated_plan["days"]:
        for index, exercise in enumerate(day["exercises"]):
            replacement = replacements.get(exercise["id"]) or replacements_by_id.get(exercise["id"])
            if replacement is None:
                continue
            targets = {
                field: value for field, value in exercise.items() if field in EXERCISE_TARGET_FIELDS
            }
            day["exercises"][index] = {**replacement, **targets}

    if updated_plan != current_plan:
        PlanInput.model_validate(updated_plan)
        updated_plan["version"] = current_plan["version"] + 1
        insert_plan(connection, updated_plan)
    connection.execute("INSERT INTO metadata VALUES (?, 'completed')", (CATALOG_TRANSITION_KEY,))


def get_plan(connection: Connection, version: int | None = None) -> dict | None:
    if version is None:
        row = connection.execute(
            "SELECT payload FROM plan_versions ORDER BY version DESC LIMIT 1"
        ).fetchone()
    else:
        row = connection.execute(
            "SELECT payload FROM plan_versions WHERE version=?", (version,)
        ).fetchone()
    if row is None:
        return None
    return json.loads(row["payload"])


def insert_plan(connection: Connection, plan: dict) -> None:
    connection.execute("INSERT INTO plan_versions VALUES (?, ?)", (plan["version"], encode(plan)))


def build_day(connection: Connection, day: DayInput, day_number: int) -> dict:
    exercises = []
    for order, target in enumerate(day.exercises, 1):
        row = connection.execute(
            "SELECT payload FROM exercises WHERE id=?", (target.id,)
        ).fetchone()
        if row is None:
            raise ValueError("Упражнение не найдено в каталоге")
        catalog_entry = json.loads(row["payload"])
        exercises.append({**catalog_entry, **target.model_dump(), "order": order})

    primary_muscles = [muscle for exercise in exercises for muscle in exercise["primaryMuscles"]]
    return {
        **day.model_dump(),
        "type": day.name,
        "day": day_number,
        "muscleGroups": list(dict.fromkeys(primary_muscles)),
        "exercises": exercises,
        "workingSets": sum(exercise["sets"] for exercise in exercises),
    }


def build_plan(connection: Connection, current: dict, update: PlanInput) -> dict:
    plan = deepcopy(current)
    plan.update(name=update.name, goal=update.goal, version=current["version"] + 1)
    plan["progression"] = plan["progression"].replace(
        "во всех трёх подходах", "во всех запланированных подходах"
    )
    days = [build_day(connection, day, number) for number, day in enumerate(update.days, 1)]
    plan.update(
        days=days,
        sessionsPerWeek=len(days),
        exerciseCount=sum(len(day["exercises"]) for day in days),
        weeklyWorkingSets=sum(day["workingSets"] for day in days),
    )
    return plan


def get_workout_day(connection: Connection, workout: dict) -> dict | None:
    version = workout.get("planVersion") or INITIAL_PLAN_VERSION
    source_plan = get_plan(connection, version)
    if source_plan is None:
        return None
    return next((day for day in source_plan["days"] if day["id"] == workout["day"]), None)


def list_workouts(connection: Connection) -> list[dict]:
    rows = connection.execute(
        "SELECT payload, day_snapshot FROM workouts ORDER BY completed_at DESC"
    )
    workouts = []
    for row in rows:
        workout = json.loads(row["payload"])
        if row["day_snapshot"]:
            workout["daySnapshot"] = json.loads(row["day_snapshot"])
        else:
            workout["daySnapshot"] = get_workout_day(connection, workout)
        workouts.append(workout)
    return workouts


def get_workout(connection: Connection, workout_id: str) -> Workout | None:
    row = connection.execute("SELECT payload FROM workouts WHERE id=?", (workout_id,)).fetchone()
    if row is None:
        return None
    return Workout.model_validate_json(row["payload"])


def insert_workout(connection: Connection, workout: Workout, day_snapshot: dict) -> None:
    connection.execute(
        "INSERT INTO workouts (id, completed_at, payload, day_snapshot) VALUES (?, ?, ?, ?)",
        (
            workout.id,
            workout.completedAt.astimezone(timezone.utc).isoformat(),
            workout.model_dump_json(exclude_unset=True),
            encode(day_snapshot),
        ),
    )
