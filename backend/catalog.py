import hashlib
import json
from pathlib import Path
from sqlite3 import Connection
from urllib.parse import quote

from backend.models import ExerciseInfo

SOURCE = "https://github.com/yuhonas/free-exercise-db"
CATALOG_TRANSITION_KEY = "catalog-original-transition-v1"
ORIGINAL_EXERCISE_REPLACEMENTS = {
    "chest_press": "Leverage_Chest_Press",
    "incline_chest_press": "Leverage_Incline_Chest_Press",
    "pec_deck": "Butterfly",
    "shoulder_press": "Leverage_Shoulder_Press",
    "rope_pushdown": "Triceps_Pushdown_-_Rope_Attachment",
    "lying_triceps_extension": "Lying_Dumbbell_Tricep_Extension",
    "neutral_lat_pulldown": "V-Bar_Pulldown",
    "straight_arm_pulldown": "Straight-Arm_Pulldown",
    "reverse_pec_deck": "Reverse_Machine_Flyes",
    "preacher_curl": "Machine_Preacher_Curls",
    "leg_press": "Leg_Press",
    "seated_leg_curl": "Seated_Leg_Curl",
    "leg_extension": "Leg_Extensions",
    "seated_calf_raise": "Seated_Calf_Raise",
    "pallof_press": "Pallof_Press",
}
MUSCLES = {
    "abdominals": "Пресс",
    "abductors": "Отводящие мышцы бедра",
    "adductors": "Приводящие мышцы бедра",
    "biceps": "Бицепс",
    "calves": "Икры",
    "chest": "Грудь",
    "forearms": "Предплечья",
    "glutes": "Ягодицы",
    "hamstrings": "Задняя поверхность бедра",
    "lats": "Широчайшие",
    "lower back": "Поясница",
    "middle back": "Спина",
    "neck": "Шея",
    "quadriceps": "Квадрицепсы",
    "shoulders": "Плечи",
    "traps": "Трапеции",
    "triceps": "Трицепс",
}
EQUIPMENT = {
    "body only": "Собственный вес",
    "machine": "Тренажёр",
    "cable": "Блок",
    "dumbbell": "Гантели",
    "dumbbells": "Гантели",
    "barbell": "Штанга",
    "kettlebells": "Гири",
    "bands": "Резинки",
    "medicine ball": "Медбол",
    "exercise ball": "Фитбол",
    "e-z curl bar": "Изогнутый гриф",
    "foam roll": "Ролик",
    "other": "Другое",
    "": "Не указано",
}


def encode(value: object) -> str:
    return json.dumps(value, ensure_ascii=False)


def load_translations() -> dict[str, dict[str, str]]:
    translations = json.loads(
        (Path(__file__).resolve().parents[1] / "data/exercise_catalog.ru.json").read_text()
    )
    for source_id, localized in translations.items():
        if not localized.get("name") or not localized.get("technique", "").strip():
            raise ValueError("Incomplete Russian translation for: " + source_id)
    return translations


def fill_catalog_techniques(connection: Connection) -> None:
    translations = load_translations()
    updates = []
    for exercise_id, payload in connection.execute("SELECT id, payload FROM exercises"):
        exercise = json.loads(payload)
        if exercise.get("source") != "free-exercise-db" or exercise.get("technique"):
            continue
        translation = translations.get(exercise.get("sourceId"))
        if translation:
            updated_exercise = ExerciseInfo.model_validate(
                {**exercise, "technique": translation["technique"]}
            ).model_dump()
            updates.append((encode(updated_exercise), exercise_id))
    connection.executemany("UPDATE exercises SET payload=? WHERE id=?", updates)


def insert_exercise(connection: Connection, exercise: dict) -> None:
    catalog_entry = ExerciseInfo.model_validate(exercise).model_dump()
    if catalog_entry["equipment"] == "dumbbells":
        catalog_entry["equipment"] = "dumbbell"
    search_terms = [
        catalog_entry["name"],
        catalog_entry["nameEn"],
        catalog_entry["equipment"],
        EQUIPMENT.get(catalog_entry["equipment"], ""),
        *catalog_entry["primaryMuscles"],
        *catalog_entry["secondaryMuscles"],
    ]
    search_text = " ".join(search_terms).casefold()
    connection.execute(
        "INSERT OR IGNORE INTO exercises (id, payload, search) VALUES (?, ?, ?)",
        (catalog_entry["id"], encode(catalog_entry), search_text),
    )


def build_imported_exercise(source_exercise: dict, translation: dict) -> dict:
    source_id = source_exercise["id"]
    source_hash = hashlib.sha256(source_id.encode()).hexdigest()[:20]
    image_urls = [
        f"https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/{quote(image_path)}"
        for image_path in source_exercise.get("images", [])
    ]
    return ExerciseInfo(
        id="free-db_" + source_hash,
        name=translation["name"],
        nameEn=source_exercise["name"],
        equipment=source_exercise.get("equipment") or "",
        primaryMuscles=[
            MUSCLES.get(muscle, muscle) for muscle in source_exercise.get("primaryMuscles", [])
        ],
        secondaryMuscles=[
            MUSCLES.get(muscle, muscle) for muscle in source_exercise.get("secondaryMuscles", [])
        ],
        technique=translation["technique"],
        imageUrl=image_urls[0] if image_urls else "",
        additionalImageUrls=image_urls[1:],
        imageSourceUrl=SOURCE,
        source="free-exercise-db",
        sourceId=source_id,
        license="Unlicense",
        category=source_exercise.get("category", "strength"),
    ).model_dump()


def import_catalog(connection: Connection, path: Path) -> dict[str, int]:
    source_exercises = json.loads(path.read_text())
    translations = load_translations()
    if not isinstance(source_exercises, list) or not source_exercises:
        raise ValueError("Expected a non-empty exercise list")

    exercises = []
    seen_ids = set()
    for source_exercise in source_exercises:
        source_id = source_exercise["id"]
        translation = translations.get(source_id)
        if not translation:
            raise ValueError("Missing Russian name for: " + source_id)
        if source_id in seen_ids:
            raise ValueError("Duplicate catalog ID: " + source_id)
        seen_ids.add(source_id)
        exercises.append(build_imported_exercise(source_exercise, translation))

    changes_before_import = connection.total_changes
    for exercise in exercises:
        insert_exercise(connection, exercise)
    return {"total": len(exercises), "added": connection.total_changes - changes_before_import}


def replace_original_exercises(connection: Connection) -> dict[str, dict]:
    catalog = [
        json.loads(row["payload"]) for row in connection.execute("SELECT payload FROM exercises")
    ]
    imported_by_source_id = {
        exercise["sourceId"]: exercise
        for exercise in catalog
        if exercise.get("source") == "free-exercise-db"
    }
    replacements = {}
    for original in catalog:
        if original.get("source") != "original-plan":
            continue
        source_id = ORIGINAL_EXERCISE_REPLACEMENTS.get(original["id"])
        if source_id is None:
            custom_exercise = {**original, "source": "custom"}
            connection.execute(
                "UPDATE exercises SET payload=? WHERE id=?",
                (encode(custom_exercise), original["id"]),
            )
            replacements[original["id"]] = custom_exercise
            continue

        imported = imported_by_source_id.get(source_id)
        if imported is None:
            raise ValueError("Missing catalog migration target: " + source_id)
        previous_ids = list(
            dict.fromkeys([*imported.get("previousExerciseIds", []), original["id"]])
        )
        replacement = ExerciseInfo.model_validate(
            {**imported, "previousExerciseIds": previous_ids}
        ).model_dump()
        original_search = connection.execute(
            "SELECT search FROM exercises WHERE id=?", (original["id"],)
        ).fetchone()["search"]
        connection.execute(
            "UPDATE exercises SET payload=?, search=search || ' ' || ? WHERE id=?",
            (encode(replacement), original_search, replacement["id"]),
        )
        connection.execute("DELETE FROM exercises WHERE id=?", (original["id"],))
        replacements[original["id"]] = replacement
    return replacements


def search_exercises(
    connection: Connection,
    query: str,
    muscle: str,
    equipment: str,
    offset: int,
    limit: int,
) -> dict:
    search_words = query.casefold().split()
    matching_exercises = []
    for row in connection.execute("SELECT payload, search FROM exercises"):
        if not all(word in row["search"] for word in search_words):
            continue
        matching_exercises.append(json.loads(row["payload"]))

    matching_exercises.sort(
        key=lambda exercise: (
            exercise.get("source") == "free-exercise-db",
            exercise["name"].casefold(),
        )
    )
    if muscle:
        matching_exercises = [
            exercise for exercise in matching_exercises if muscle in exercise["primaryMuscles"]
        ]
    if equipment:
        matching_exercises = [
            exercise for exercise in matching_exercises if exercise["equipment"] == equipment
        ]
    return {
        "items": matching_exercises[offset : offset + limit],
        "total": len(matching_exercises),
        "offset": offset,
        "limit": limit,
    }


def get_exercise_filters(connection: Connection) -> dict:
    exercises = [
        json.loads(row["payload"]) for row in connection.execute("SELECT payload FROM exercises")
    ]
    muscles = {muscle for exercise in exercises for muscle in exercise["primaryMuscles"]}
    equipment_ids = {exercise["equipment"] for exercise in exercises}
    return {
        "muscles": sorted(muscles),
        "equipment": [
            {"id": equipment_id, "name": EQUIPMENT.get(equipment_id, equipment_id)}
            for equipment_id in sorted(equipment_ids)
        ],
        "total": len(exercises),
    }
