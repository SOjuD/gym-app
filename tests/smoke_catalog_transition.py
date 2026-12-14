import os

from playwright.sync_api import expect, sync_playwright

BASE = os.getenv("TRAININGS_TEST_URL", "http://127.0.0.1:8000")

with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    context = browser.new_context(viewport={"width": 390, "height": 844})
    current_plan = context.request.get(BASE + "/api/v1/plan").json()
    legacy_plan = context.request.get(BASE + "/api/v1/plans/1").json()
    assert context.request.get(BASE + "/api/v1/workouts").json() == []
    legacy_day = legacy_plan["days"][0]
    legacy_exercise = legacy_day["exercises"][0]
    current_exercise = current_plan["days"][0]["exercises"][0]
    pending = {
        "id": "legacy-pending-transition",
        "day": legacy_day["id"],
        "startedAt": "2026-12-08T10:00:00Z",
        "completedAt": "2026-12-08T11:00:00Z",
        "sets": [{"exerciseId": legacy_exercise["id"], "number": 1, "weight": 40, "reps": 10}],
        "feedback": "",
    }
    draft = {
        "id": "legacy-active-transition",
        "day": legacy_day["id"],
        "planVersion": 1,
        "daySnapshot": legacy_day,
        "startedAt": "2026-12-08T12:00:00Z",
        "sets": {legacy_exercise["id"] + ":1": {"weight": "42", "reps": "9", "done": True}},
        "feedback": "",
    }
    page = context.new_page()
    page.route("https://**", lambda route: route.abort())
    page.on("dialog", lambda dialog: dialog.accept())
    page.goto(BASE)
    page.get_by_role("button", name="Начать тренировку", exact=False).wait_for()
    page.evaluate(
        """({ plan, draft, pending }) => {
            localStorage.setItem('trainings:plan', JSON.stringify(plan));
            localStorage.setItem('trainings:draft', JSON.stringify(draft));
            localStorage.setItem('trainings:pending', JSON.stringify([pending]));
        }""",
        {"plan": legacy_plan, "draft": draft, "pending": pending},
    )
    page.reload()
    expect(page.get_by_text("1 / 21 подходов")).to_be_visible()
    expect(page.get_by_label(legacy_exercise["name"] + " вес 1", exact=True)).to_have_value("42")
    page.get_by_role("button", name="Завершить тренировку", exact=True).click()
    expect(page.get_by_text("2 тренировок · 0 ожидают синхронизации")).to_be_visible()
    history = context.request.get(BASE + "/api/v1/workouts").json()
    assert len(history) == 2
    assert all(workout["daySnapshot"] == legacy_day for workout in history)
    assert history[0]["sets"][0]["exerciseId"] == legacy_exercise["id"]
    assert history[0]["sets"][0]["weight"] == 42
    assert (
        context.request.put(BASE + "/api/v1/workouts/" + pending["id"], data=pending).status == 200
    )
    page.locator("nav").get_by_role("button", name="План").click()
    page.get_by_role("button", name="Начать тренировку", exact=False).click()
    expect(page.get_by_label(current_exercise["name"] + " вес 1", exact=True)).to_have_value("42")
    saved_draft = page.evaluate("JSON.parse(localStorage.getItem('trainings:draft'))")
    assert saved_draft["planVersion"] == current_plan["version"]
    assert saved_draft["daySnapshot"]["exercises"][0]["id"] == current_exercise["id"]
    assert context.request.get(BASE + "/api/v1/plans/1").json() == legacy_plan
    print("Catalog transition smoke: legacy draft, queue, history, retries and previous weights OK")
    browser.close()
