import os
import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path
from uuid import uuid4

from fastapi import FastAPI, HTTPException, Query
from fastapi.staticfiles import StaticFiles

from backend.catalog import get_exercise_filters, insert_exercise, search_exercises
from backend.models import CustomExercise, PlanInput, Workout
from backend.store import (
    backup_before_catalog_transition,
    build_plan,
    get_plan,
    get_workout,
    get_workout_day,
    initialize,
    insert_plan,
    insert_workout,
    list_workouts,
)

ROOT = Path(__file__).resolve().parents[1]
DATA = Path(os.getenv("TRAININGS_DATA", ROOT / "data"))
DB = DATA / "trainings.sqlite3"
DATABASE_TIMEOUT_SECONDS = 15
app = FastAPI(title="Trainings")


@contextmanager
def db() -> Iterator[sqlite3.Connection]:
    DATA.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DB, timeout=DATABASE_TIMEOUT_SECONDS)
    connection.row_factory = sqlite3.Row
    try:
        connection.execute("BEGIN IMMEDIATE")
        backup_before_catalog_transition(connection, DB)
        initialize(connection)
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


@app.get("/api/v1/plan")
def plan():
    with db() as connection:
        return get_plan(connection)


@app.put("/api/v1/plan")
def update_plan(update: PlanInput):
    with db() as connection:
        current_plan = get_plan(connection)
        if current_plan["version"] != update.version:
            raise HTTPException(
                409, "План уже изменён на другом устройстве. Откройте редактор заново."
            )
        try:
            updated_plan = build_plan(connection, current_plan, update)
        except ValueError as error:
            raise HTTPException(422, str(error)) from error
        insert_plan(connection, updated_plan)
        return updated_plan


@app.get("/api/v1/plans/{version}")
def plan_version(version: int):
    with db() as connection:
        saved_plan = get_plan(connection, version)
        if saved_plan is None:
            raise HTTPException(404, "Версия плана не найдена")
        return saved_plan


@app.get("/api/v1/exercises")
def exercises(
    q: str = Query(default="", max_length=200),
    muscle: str = "",
    equipment: str = "",
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=40, ge=1, le=100),
):
    with db() as connection:
        return search_exercises(connection, q, muscle, equipment, offset, limit)


@app.get("/api/v1/exercises/filters")
def exercise_filters():
    with db() as connection:
        return get_exercise_filters(connection)


@app.post("/api/v1/exercises", status_code=201)
def create_exercise(exercise: CustomExercise):
    catalog_entry = {
        **exercise.model_dump(exclude={"id", "previousExerciseIds"}),
        "id": "custom_" + uuid4().hex,
        "source": "custom",
    }
    with db() as connection:
        insert_exercise(connection, catalog_entry)
    return catalog_entry


@app.get("/api/v1/workouts")
def history():
    with db() as connection:
        return list_workouts(connection)


def validate_workout_sets(workout: Workout, day: dict) -> None:
    allowed_set_counts = {exercise["id"]: exercise["sets"] for exercise in day["exercises"]}
    seen_sets = set()
    for result in workout.sets:
        set_key = (result.exerciseId, result.number)
        unknown_exercise = result.exerciseId not in allowed_set_counts
        exceeds_set_count = (
            not unknown_exercise and result.number > allowed_set_counts[result.exerciseId]
        )
        if unknown_exercise or exceeds_set_count or set_key in seen_sets:
            raise HTTPException(422, "Некорректный или повторяющийся подход")
        seen_sets.add(set_key)


@app.put("/api/v1/workouts/{workout_id}")
def save(workout_id: str, workout: Workout):
    if workout_id != workout.id or workout.completedAt < workout.startedAt:
        raise HTTPException(422, "Некорректные данные тренировки")

    with db() as connection:
        day_snapshot = get_workout_day(connection, workout.model_dump())
        if not day_snapshot:
            raise HTTPException(422, "День или версия плана не найдены")
        validate_workout_sets(workout, day_snapshot)

        existing_workout = get_workout(connection, workout_id)
        if existing_workout is None:
            insert_workout(connection, workout, day_snapshot)
        elif existing_workout.model_dump(mode="json") != workout.model_dump(mode="json"):
            raise HTTPException(409, "Тренировка уже сохранена с другими данными")

    return {"id": workout_id, "saved": True}


@app.get("/api/v1/integrations/ha/status")
def status():
    workouts = history()
    days = plan()["days"]
    next_day = days[0]
    if workouts:
        last_day_id = workouts[0]["day"]
        for index, day in enumerate(days):
            if day["id"] == last_day_id:
                next_day = days[(index + 1) % len(days)]
                break

    return {
        "next_workout": next_day["name"],
        "next_workout_id": next_day["id"],
        "last_workout": workouts[0]["completedAt"] if workouts else None,
        "total_workouts": len(workouts),
    }


@app.get("/api/v1/health")
def health():
    return {"status": "ok"}


frontend_directory = ROOT / "frontend/dist"
if frontend_directory.exists():
    app.mount("/", StaticFiles(directory=frontend_directory, html=True), name="frontend")
