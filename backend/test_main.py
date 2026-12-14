import json
import re
import sqlite3
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from copy import deepcopy
from pathlib import Path

from fastapi.testclient import TestClient

from backend import main
from backend.catalog import import_catalog


class TestAPI(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.old = main.DATA, main.DB
        main.DATA = Path(self.temp.name)
        main.DB = main.DATA / "test.sqlite"
        self.client = TestClient(main.app)

    def tearDown(self):
        main.DATA, main.DB = self.old
        self.temp.cleanup()

    def test_plan_and_save(self):
        p = self.client.get("/api/v1/plan").json()
        self.assertEqual(sum(len(d["exercises"]) for d in p["days"]), 19)
        self.assertEqual(sum(e["sets"] for d in p["days"] for e in d["exercises"]), 57)
        w = {
            "id": "test",
            "day": "PUSH",
            "startedAt": "2026-12-08T10:00:00Z",
            "completedAt": "2026-12-08T11:00:00Z",
            "sets": [{"exerciseId": "chest_press", "number": 1, "weight": 40, "reps": 10}],
        }
        for _ in range(2):
            self.assertEqual(self.client.put("/api/v1/workouts/test", json=w).status_code, 200)
        self.assertEqual(len(self.client.get("/api/v1/workouts").json()), 1)
        self.assertEqual(
            self.client.get("/api/v1/integrations/ha/status").json()["next_workout"], "Спина"
        )
        w["sets"][0]["reps"] = 12
        self.assertEqual(self.client.put("/api/v1/workouts/test", json=w).status_code, 409)
        w["sets"][0]["number"] = 99
        self.assertEqual(self.client.put("/api/v1/workouts/test", json=w).status_code, 422)

    def workout(self, version=None, day="PUSH", exercise="chest_press", identity="test"):
        value = {
            "id": identity,
            "day": day,
            "startedAt": "2026-12-08T10:00:00Z",
            "completedAt": "2026-12-08T11:00:00Z",
            "sets": [{"exerciseId": exercise, "number": 1, "weight": 40, "reps": 10}],
        }
        if version is not None:
            value["planVersion"] = version
        return value

    def test_seed_and_catalog_in_sqlite_without_network(self):
        source = (main.ROOT / "data/workout_plan.json").read_bytes()
        p = self.client.get("/api/v1/plan").json()
        self.assertEqual([d["id"] for d in p["days"]], ["PUSH", "PULL", "LEGS"])
        self.assertEqual([d["name"] for d in p["days"]], ["Грудь и плечи", "Спина", "Ноги"])
        self.assertEqual(p["version"], 2)
        result = self.client.get("/api/v1/exercises", params={"limit": 100}).json()
        self.assertEqual(result["total"], 884)
        self.assertEqual(len(result["items"]), 100)
        found = self.client.get(
            "/api/v1/exercises",
            params={"q": "bench press", "muscle": "Грудь", "equipment": "barbell"},
        ).json()
        self.assertGreater(found["total"], 0)
        self.assertTrue(all("Жим" in e["name"] or "жим" in e["name"] for e in found["items"]))
        self.assertGreater(
            self.client.get("/api/v1/exercises", params={"q": "жим гантелей"}).json()["total"], 0
        )
        with main.db() as c:
            self.assertEqual(
                import_catalog(c, main.ROOT / "data/exercise_catalog.json")["added"], 0
            )
        self.assertEqual((main.ROOT / "data/workout_plan.json").read_bytes(), source)

    def test_edit_replace_custom_and_reload(self):
        p = self.client.get("/api/v1/plan").json()
        custom = self.client.post(
            "/api/v1/exercises",
            json={
                "name": "Моё упражнение",
                "primaryMuscles": ["Грудь"],
                "equipment": "machine",
                "technique": "Плавное движение.",
            },
        )
        self.assertEqual(custom.status_code, 201, custom.text)
        exercise = custom.json()
        target = {
            **p["days"][0]["exercises"][0],
            "id": exercise["id"],
            "sets": 2,
            "reps": {"min": 6, "max": 9},
            "restSeconds": {"min": 60, "max": 90},
        }
        p["days"] = [
            {
                **p["days"][2],
                "id": "day_new",
                "name": "Всё тело",
                "exercises": [target],
                "workingSets": 999,
            },
            {**p["days"][1], "name": "Тренировка Б"},
        ]
        saved = self.client.put("/api/v1/plan", json=p)
        self.assertEqual(saved.status_code, 200, saved.text)
        updated = saved.json()
        self.assertEqual(updated["version"], p["version"] + 1)
        self.assertEqual(updated["sessionsPerWeek"], 2)
        self.assertEqual(updated["exerciseCount"], 7)
        self.assertEqual(updated["weeklyWorkingSets"], 20)
        self.assertEqual(updated["days"][0]["workingSets"], 2)
        self.assertEqual(updated["days"][0]["exercises"][0]["name"], "Моё упражнение")
        self.assertEqual(updated["days"][0]["exercises"][0]["reps"]["max"], 9)
        self.assertEqual(TestClient(main.app).get("/api/v1/plan").json(), updated)
        self.assertEqual(
            self.client.get("/api/v1/exercises", params={"q": "моё"}).json()["total"], 1
        )
        new_workout = self.workout(updated["version"], "day_new", exercise["id"])
        self.assertEqual(
            self.client.put("/api/v1/workouts/test", json=new_workout).status_code, 200
        )
        self.assertEqual(
            self.client.get("/api/v1/integrations/ha/status").json()["next_workout"], "Тренировка Б"
        )

    def test_old_workouts_and_retries_survive_deleted_days(self):
        p = self.client.get("/api/v1/plan").json()
        old = self.workout()
        self.assertEqual(self.client.put("/api/v1/workouts/test", json=old).status_code, 200)
        p["days"] = [p["days"][2]]
        self.assertEqual(self.client.put("/api/v1/plan", json=p).status_code, 200)
        self.assertEqual(self.client.put("/api/v1/workouts/test", json=old).status_code, 200)
        for version in (None, 1):
            queued = self.workout(version, identity="queued" + str(version))
            self.assertEqual(
                self.client.put("/api/v1/workouts/" + queued["id"], json=queued).status_code, 200
            )
        history = self.client.get("/api/v1/workouts").json()
        self.assertEqual(len(history), 3)
        self.assertEqual(
            history[0]["daySnapshot"]["exercises"][0]["name"], "Вертикальный жим на грудь сидя"
        )
        self.assertEqual(history[0]["daySnapshot"]["name"], "Грудь и плечи")
        old["sets"][0]["reps"] = 12
        self.assertEqual(self.client.put("/api/v1/workouts/test", json=old).status_code, 409)
        invalid = self.workout(2, identity="invalid")
        self.assertEqual(self.client.put("/api/v1/workouts/invalid", json=invalid).status_code, 422)
        self.assertEqual(
            self.client.get("/api/v1/integrations/ha/status").json()["next_workout"], "Ноги"
        )

    def test_migration_of_legacy_workout_table(self):
        workout = self.workout()
        payload = json.dumps(workout)
        with sqlite3.connect(main.DB) as c:
            c.execute(
                "CREATE TABLE workouts (id TEXT PRIMARY KEY, completed_at TEXT NOT NULL, payload TEXT NOT NULL)"
            )
            c.execute(
                "INSERT INTO workouts VALUES (?,?,?)", ("test", workout["completedAt"], payload)
            )
        h = self.client.get("/api/v1/workouts").json()
        self.assertEqual(h[0]["daySnapshot"]["id"], "PUSH")
        self.assertEqual(self.client.put("/api/v1/workouts/test", json=workout).status_code, 200)
        with main.db() as c:
            self.assertEqual(c.execute("SELECT payload FROM workouts").fetchone()[0], payload)

    def test_validation_atomicity_and_conflicts(self):
        p = self.client.get("/api/v1/plan").json()
        variants = []
        for field, value in [
            ("sets", 0),
            ("reps", {"min": 15, "max": 8}),
            ("restSeconds", {"min": 90, "max": 10}),
            ("id", "missing"),
        ]:
            candidate = deepcopy(p)
            candidate["days"][0]["exercises"][0][field] = value
            variants.append(candidate)
        for days in (
            [],
            [p["days"][0], p["days"][0]],
            [{**p["days"][0], "exercises": []}],
            [{**p["days"][0], "exercises": [p["days"][0]["exercises"][0]] * 2}],
        ):
            variants.append({**p, "days": days})
        for candidate in variants:
            self.assertEqual(self.client.put("/api/v1/plan", json=candidate).status_code, 422)
            self.assertEqual(self.client.get("/api/v1/plan").json(), p)
        with ThreadPoolExecutor(max_workers=2) as pool:
            codes = list(
                pool.map(lambda _: self.client.put("/api/v1/plan", json=p).status_code, range(2))
            )
        self.assertEqual(sorted(codes), [200, 409])
        self.assertEqual(self.client.get("/api/v1/plans/" + str(p["version"])).json(), p)
        self.assertEqual(self.client.get("/api/v1/plans/999").status_code, 404)

    def test_custom_validation_and_failed_import_rollback(self):
        self.client.get("/api/v1/plan")
        for exercise in (
            {"name": " "},
            {"name": "Test", "imageUrl": "javascript:alert(1)"},
            {"name": "Test", "source": "original-plan"},
            {"name": "Test", "previousExerciseIds": ["chest_press"]},
            {"name": "Test", "id": "chest_press"},
        ):
            self.assertEqual(self.client.post("/api/v1/exercises", json=exercise).status_code, 422)
        items = json.loads((main.ROOT / "data/exercise_catalog.json").read_text())
        path = main.DATA / "broken.json"
        path.write_text(json.dumps([items[0], items[0]]))
        with self.assertRaises(ValueError):
            with main.db() as c:
                import_catalog(c, path)
        self.assertEqual(self.client.get("/api/v1/exercises").json()["total"], 884)

    def test_entire_catalog_has_complete_russian_instructions(self):
        source = json.loads((main.ROOT / "data/exercise_catalog.json").read_text())
        translations = json.loads((main.ROOT / "data/exercise_catalog.ru.json").read_text())
        self.assertEqual(set(translations), {row["id"] for row in source})
        for row in source:
            localized = translations[row["id"]]
            self.assertRegex(localized["name"], r"[А-Яа-яЁё]")
            self.assertRegex(localized["technique"], r"[А-Яа-яЁё]")
            self.assertLessEqual(
                set(re.findall(r"[A-Za-z]+", localized["technique"])),
                {"EZ", "E", "Z", "J", "V", "W", "D"},
                row["id"],
            )
            steps = re.findall(r"^\d+\. ", localized["technique"], re.MULTILINE)
            self.assertEqual(
                len(steps), sum(bool(step.strip()) for step in row["instructions"]), row["id"]
            )
            if not row["instructions"]:
                self.assertIn("В исходном каталоге нет описания техники", localized["technique"])
        items = []
        for offset in range(0, 884, 100):
            items.extend(
                self.client.get(
                    "/api/v1/exercises", params={"offset": offset, "limit": 100}
                ).json()["items"]
            )
        self.assertEqual(len(items), 884)
        for e in items:
            self.assertRegex(e["name"], r"[А-Яа-яЁё]")
            if e["source"] == "free-exercise-db":
                self.assertEqual(e["technique"], translations[e["sourceId"]]["technique"])

    def test_existing_catalog_receives_translations_without_changing_history(self):
        self.client.get("/api/v1/plan")
        self.assertEqual(
            self.client.put("/api/v1/workouts/test", json=self.workout()).status_code, 200
        )
        with main.db() as conn:
            imported = [
                json.loads(row["payload"])
                for row in conn.execute("SELECT payload FROM exercises")
                if json.loads(row["payload"])["source"] == "free-exercise-db"
            ]
            empty, edited = imported[:2]
            empty["technique"] = ""
            edited["technique"] = "Updated technique."
            for exercise in (empty, edited):
                conn.execute(
                    "UPDATE exercises SET payload=? WHERE id=?",
                    (json.dumps(exercise, ensure_ascii=False), exercise["id"]),
                )
            conn.execute("DELETE FROM metadata WHERE key='catalog-ru-technique-v1'")
            plans_before = list(conn.execute("SELECT * FROM plan_versions"))
            workouts_before = list(conn.execute("SELECT * FROM workouts"))
            untouched_before = list(
                conn.execute("SELECT * FROM exercises WHERE id != ?", (empty["id"],))
            )
        with main.db() as conn:
            filled = json.loads(
                conn.execute("SELECT payload FROM exercises WHERE id=?", (empty["id"],)).fetchone()[
                    0
                ]
            )
            self.assertTrue(filled["technique"])
            self.assertEqual({**filled, "technique": ""}, empty)
            self.assertEqual(list(conn.execute("SELECT * FROM plan_versions")), plans_before)
            self.assertEqual(list(conn.execute("SELECT * FROM workouts")), workouts_before)
            self.assertEqual(
                list(conn.execute("SELECT * FROM exercises WHERE id != ?", (empty["id"],))),
                untouched_before,
            )
            changes = conn.total_changes
            main.initialize(conn)
            self.assertEqual(conn.total_changes, changes)

    def test_invalid_workout_retries_preserve_saved_history(self):
        workout = self.workout()
        self.assertEqual(self.client.put("/api/v1/workouts/test", json=workout).status_code, 200)
        saved_history = self.client.get("/api/v1/workouts").json()
        invalid_workouts = []

        duplicate_set = deepcopy(workout)
        duplicate_set["sets"].append(deepcopy(duplicate_set["sets"][0]))
        invalid_workouts.append(("duplicate set", duplicate_set))

        for field, value in (("exerciseId", "unknown"), ("number", 4)):
            invalid_set = deepcopy(workout)
            invalid_set["sets"][0][field] = value
            invalid_workouts.append((field, invalid_set))
        invalid_workouts.extend(
            [
                ("unknown version", {**workout, "planVersion": 999}),
                ("invalid time order", {**workout, "completedAt": "2026-12-08T09:00:00Z"}),
            ]
        )

        for scenario, candidate in invalid_workouts:
            with self.subTest(scenario=scenario):
                response = self.client.put("/api/v1/workouts/test", json=candidate)
                self.assertEqual(response.status_code, 422)
                self.assertEqual(self.client.get("/api/v1/workouts").json(), saved_history)

        response = self.client.put("/api/v1/workouts/different-id", json=workout)
        self.assertEqual(response.status_code, 422)
        self.assertEqual(self.client.get("/api/v1/workouts").json(), saved_history)

    def test_concurrent_workout_retries_create_one_record(self):
        workout = self.workout()
        with ThreadPoolExecutor(max_workers=4) as pool:
            responses = list(
                pool.map(lambda _: self.client.put("/api/v1/workouts/test", json=workout), range(4))
            )
        self.assertEqual([response.status_code for response in responses], [200] * 4)
        self.assertEqual(len(self.client.get("/api/v1/workouts").json()), 1)

        explicit_defaults = {**workout, "planVersion": None, "feedback": ""}
        response = self.client.put("/api/v1/workouts/test", json=explicit_defaults)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(self.client.get("/api/v1/workouts").json()), 1)
