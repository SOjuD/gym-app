import os, json, sqlite3
from pathlib import Path
from datetime import datetime, timezone
from fastapi import FastAPI, HTTPException, Request
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from typing import Optional
from contextlib import contextmanager

ROOT = Path(__file__).resolve().parents[1]
DATA = Path(os.getenv("TRAININGS_DATA", ROOT / "data"))
PLAN = json.loads((ROOT / "data/workout_plan.json").read_text())
DB = DATA / "trainings.sqlite3"
app = FastAPI(title="Trainings MVP")
@contextmanager
def db():
    DATA.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB)
    conn.row_factory = sqlite3.Row
    try:
        conn.execute("CREATE TABLE IF NOT EXISTS workouts (id TEXT PRIMARY KEY, completed_at TEXT NOT NULL, payload TEXT NOT NULL)")
        yield conn
        conn.commit()
    finally:
        conn.close()

class SetResult(BaseModel):
    exerciseId: str
    number: int = Field(ge=1)
    weight: Optional[float] = Field(default=None, ge=0)
    reps: int = Field(ge=1, le=999)

class Workout(BaseModel):
    id: str = Field(min_length=1,max_length=100)
    day: str
    startedAt: datetime
    completedAt: datetime
    sets: list[SetResult] = Field(min_length=1, max_length=100)
    feedback: str = Field(default="",max_length=2000)

@app.get("/api/v1/plan")
def plan():
    return PLAN

@app.get("/api/v1/workouts")
def history():
    with db() as c:
        return [json.loads(r["payload"]) for r in c.execute("SELECT payload FROM workouts ORDER BY completed_at DESC")]

@app.put("/api/v1/workouts/{workout_id}")
def save(workout_id: str, workout: Workout):
    if workout_id != workout.id or workout.completedAt < workout.startedAt:
        raise HTTPException(422, "Invalid workout")
    day = next((d for d in PLAN["days"] if d["type"] == workout.day), None)
    if not day:
        raise HTTPException(422, "Unknown day")
    allowed = {e["id"]:e["sets"] for e in day["exercises"]}
    seen = set()
    for s in workout.sets:
        key = (s.exerciseId,s.number)
        if s.exerciseId not in allowed or s.number > allowed[s.exerciseId] or key in seen:
            raise HTTPException(422,"Invalid or duplicate set")
        seen.add(key)
    payload=workout.model_dump_json()
    with db() as c:
        existing=c.execute("SELECT payload FROM workouts WHERE id=?", (workout_id,)).fetchone()
        if existing and json.loads(existing["payload"]) != json.loads(payload):
            raise HTTPException(409,"Workout already exists with different data")
        c.execute("INSERT OR IGNORE INTO workouts VALUES (?,?,?)",(workout_id,workout.completedAt.astimezone(timezone.utc).isoformat(),payload))
    return {"id":workout_id,"saved":True}

@app.get("/api/v1/integrations/ha/status")
def status():
    items=history()
    days=[d["type"] for d in PLAN["days"]]
    next_day=days[(days.index(items[0]["day"])+1)%len(days)] if items else days[0]
    return {"next_workout":next_day,"last_workout":items[0]["completedAt"] if items else None,"total_workouts":len(items)}

@app.get("/api/v1/health")
def health():
    return {"status":"ok"}

dist=ROOT/"frontend/dist"
if dist.exists():
    app.mount("/",StaticFiles(directory=dist,html=True),name="frontend")
