import json
import sqlite3
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from copy import deepcopy
from pathlib import Path

from fastapi.testclient import TestClient

from backend import main
from backend.catalog import CATALOG_TRANSITION_KEY, encode, import_catalog, insert_exercise
from backend.store import create_tables, insert_plan, seed_initial_plan, seed_plan


class TestCatalogTransition(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.previous_paths = main.DATA, main.DB
        main.DATA = Path(self.directory.name)
        main.DB = main.DATA / "test.sqlite3"
        self.client = TestClient(main.app)
        self.workout = {
            "id": "completed-before-transition",
            "day": "PUSH",
            "planVersion": 1,
            "startedAt": "2026-12-08T10:00:00Z",
            "completedAt": "2026-12-08T11:00:00Z",
            "sets": [{"exerciseId": "chest_press", "number": 1, "weight": 40, "reps": 10}],
        }
        with closing(sqlite3.connect(main.DB)) as connection, connection:
            connection.row_factory = sqlite3.Row
            create_tables(connection)
            seed_initial_plan(connection)
            import_catalog(connection, main.ROOT / "data/exercise_catalog.json")
            connection.executemany(
                "INSERT INTO metadata VALUES (?, 'imported')",
                [("catalog-v1",), ("catalog-ru-technique-v1",)],
            )
            snapshot = seed_plan()["days"][0]
            connection.execute(
                "INSERT INTO workouts VALUES (?, ?, ?, ?)",
                (
                    self.workout["id"],
                    self.workout["completedAt"],
                    encode(self.workout),
                    encode(snapshot),
                ),
            )

    def tearDown(self):
        main.DATA, main.DB = self.previous_paths
        self.directory.cleanup()

    def saved_rows(self, path: Path | None = None) -> dict[str, list]:
        database_path = path or main.DB
        with closing(
            sqlite3.connect(database_path.resolve().as_uri() + "?mode=ro", uri=True)
        ) as connection:
            return {
                table: connection.execute(f"SELECT * FROM {table} ORDER BY 1").fetchall()
                for table in ("exercises", "plan_versions", "workouts", "metadata")
            }

    def test_backup_and_transition_preserve_plan_targets_and_saved_history(self):
        customized_plan = seed_plan()
        customized_plan.update(version=7, name="Мой план", goal="Моя цель")
        customized_plan["days"].reverse()
        for day in customized_plan["days"]:
            day["weekday"] = "monday"
            day["name"] += " · утро"
            day["exercises"].reverse()
            for exercise in day["exercises"]:
                exercise.update(
                    sets=4,
                    reps={"min": 6, "max": 9, "perSide": True},
                    restSeconds={"min": 45, "max": 75},
                    weightKg=27.5,
                )
            day["workingSets"] = 4 * len(day["exercises"])
        customized_plan["weeklyWorkingSets"] = 76
        with closing(sqlite3.connect(main.DB)) as connection, connection:
            insert_plan(connection, customized_plan)
            insert_exercise(
                connection, {"id": "custom-existing", "name": "Моё", "source": "custom"}
            )
        before = self.saved_rows()

        updated = self.client.get("/api/v1/plan").json()

        self.assertEqual(updated["version"], 8)
        self.assertEqual(
            {key: value for key, value in updated.items() if key not in ("days", "version")},
            {
                key: value
                for key, value in customized_plan.items()
                if key not in ("days", "version")
            },
        )
        for old_day, new_day in zip(customized_plan["days"], updated["days"], strict=True):
            self.assertEqual(
                {key: value for key, value in new_day.items() if key != "exercises"},
                {key: value for key, value in old_day.items() if key != "exercises"},
            )
            for old, new in zip(old_day["exercises"], new_day["exercises"], strict=True):
                for field in ("sets", "reps", "restSeconds", "weightKg", "order"):
                    self.assertEqual(new.get(field), old.get(field))
                if old["id"] in {
                    "lateral_raise",
                    "glute_drive",
                    "chest_supported_row",
                    "seated_hammer_curl",
                }:
                    self.assertEqual(new["id"], old["id"])
                    self.assertEqual(new["source"], "custom")
                    self.assertEqual(new["technique"], old["technique"])
                else:
                    self.assertTrue(new["id"].startswith("free-db_"))
                    self.assertEqual(new["source"], "free-exercise-db")
                    self.assertIn(old["id"], new["previousExerciseIds"])

        backups = list((main.DATA / "backups").glob("catalog-transition-*.sqlite3"))
        self.assertEqual(len(backups), 1)
        self.assertEqual(self.saved_rows(backups[0]), before)
        after = self.saved_rows()
        self.assertEqual(after["workouts"], before["workouts"])
        self.assertEqual(after["plan_versions"][:-1], before["plan_versions"])
        entries = [json.loads(row[1]) for row in after["exercises"]]
        self.assertEqual(sum(entry["source"] == "free-exercise-db" for entry in entries), 880)
        self.assertEqual(sum(entry["source"] == "custom" for entry in entries), 5)
        self.assertNotIn("original-plan", {entry["source"] for entry in entries})
        self.assertEqual(self.client.get("/api/v1/plans/7").json(), customized_plan)
        history = self.client.get("/api/v1/workouts").json()
        self.assertEqual(history[0]["sets"], self.workout["sets"])
        self.assertEqual(history[0]["daySnapshot"], seed_plan()["days"][0])
        self.assertEqual(self.client.get("/api/v1/plan").json(), updated)
        self.assertEqual(self.saved_rows(), after)
        self.assertEqual(list((main.DATA / "backups").glob("*.sqlite3")), backups)

    def test_old_drafts_legacy_queues_and_idempotent_retries_remain_valid(self):
        plan = self.client.get("/api/v1/plan").json()
        self.assertEqual(
            self.client.put(
                "/api/v1/workouts/" + self.workout["id"], json=self.workout
            ).status_code,
            200,
        )
        for version in (None, 1):
            queued = {**self.workout, "id": "queued-" + str(version)}
            if version is None:
                queued.pop("planVersion")
            response = self.client.put("/api/v1/workouts/" + queued["id"], json=queued)
            self.assertEqual(response.status_code, 200, response.text)
        new_workout = {
            **self.workout,
            "id": "after-transition",
            "planVersion": plan["version"],
            "sets": [
                {**self.workout["sets"][0], "exerciseId": plan["days"][0]["exercises"][0]["id"]}
            ],
        }
        response = self.client.put("/api/v1/workouts/after-transition", json=new_workout)
        self.assertEqual(response.status_code, 200, response.text)
        changed_retry = deepcopy(self.workout)
        changed_retry["sets"][0]["weight"] = 45
        self.assertEqual(
            self.client.put(
                "/api/v1/workouts/" + self.workout["id"], json=changed_retry
            ).status_code,
            409,
        )
        self.assertEqual(len(self.client.get("/api/v1/workouts").json()), 4)

    def test_missing_target_rolls_back_the_entire_transition(self):
        with closing(sqlite3.connect(main.DB)) as connection, connection:
            connection.execute(
                "DELETE FROM exercises WHERE json_extract(payload, '$.sourceId')='Leg_Press'"
            )
        before = self.saved_rows()

        with self.assertRaisesRegex(ValueError, "Missing catalog migration target"):
            self.client.get("/api/v1/plan")

        self.assertEqual(self.saved_rows(), before)
        backups = list((main.DATA / "backups").glob("*.sqlite3"))
        self.assertEqual(len(backups), 1)
        self.assertEqual(self.saved_rows(backups[0]), before)

    def test_existing_imported_selection_keeps_aliases_through_plan_edits_and_reimport(self):
        plan = seed_plan()
        plan["version"] = 3
        with closing(sqlite3.connect(main.DB)) as connection, connection:
            imported = json.loads(
                connection.execute(
                    "SELECT payload FROM exercises WHERE json_extract(payload, '$.sourceId')=?",
                    ("Leverage_Chest_Press",),
                ).fetchone()[0]
            )
            plan["days"][0]["exercises"][0].update(imported, weightKg=35)
            insert_plan(connection, plan)

        updated = self.client.get("/api/v1/plan").json()
        selected = updated["days"][0]["exercises"][0]
        self.assertEqual(selected["id"], imported["id"])
        self.assertEqual(selected["weightKg"], 35)
        self.assertEqual(selected["previousExerciseIds"], ["chest_press"])
        response = self.client.put("/api/v1/plan", json=updated)
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(
            response.json()["days"][0]["exercises"][0]["previousExerciseIds"], ["chest_press"]
        )
        with main.db() as connection:
            self.assertEqual(
                import_catalog(connection, main.ROOT / "data/exercise_catalog.json")["added"], 0
            )
        result = self.client.get(
            "/api/v1/exercises", params={"q": "Вертикальный жим на грудь сидя"}
        ).json()
        self.assertEqual([entry["id"] for entry in result["items"]], [imported["id"]])
        self.assertEqual(result["items"][0]["previousExerciseIds"], ["chest_press"])

    def test_backup_failure_prevents_database_changes(self):
        (main.DATA / "backups").write_text("Backup directory is unavailable")
        before = self.saved_rows()

        with self.assertRaises(FileExistsError):
            self.client.get("/api/v1/plan")

        self.assertEqual(self.saved_rows(), before)

    def test_conflicting_day_exercises_roll_back_without_losing_targets(self):
        plan = seed_plan()
        plan["version"] = 2
        with closing(sqlite3.connect(main.DB)) as connection, connection:
            imported = json.loads(
                connection.execute(
                    "SELECT payload FROM exercises WHERE json_extract(payload, '$.sourceId')=?",
                    ("Leverage_Chest_Press",),
                ).fetchone()[0]
            )
            target = {**plan["days"][0]["exercises"][0], **imported}
            plan["days"][0]["exercises"].append(target)
            insert_plan(connection, plan)
        before = self.saved_rows()

        with self.assertRaisesRegex(ValueError, "Duplicate exercise in day"):
            self.client.get("/api/v1/plan")

        self.assertEqual(self.saved_rows(), before)

    def test_concurrent_initialization_migrates_and_backs_up_once(self):
        with ThreadPoolExecutor(max_workers=4) as executor:
            responses = list(executor.map(lambda _: self.client.get("/api/v1/plan"), range(4)))

        self.assertEqual([response.status_code for response in responses], [200] * 4)
        self.assertEqual([response.json()["version"] for response in responses], [2] * 4)
        self.assertEqual(len(list((main.DATA / "backups").glob("*.sqlite3"))), 1)
        versions = self.saved_rows()["plan_versions"]
        self.assertEqual([row[0] for row in versions], [1, 2])
        metadata = dict(self.saved_rows()["metadata"])
        self.assertEqual(metadata[CATALOG_TRANSITION_KEY], "completed")
