import os

from playwright.sync_api import sync_playwright

BASE = os.getenv("TRAININGS_TEST_URL", "http://127.0.0.1:8000")

with sync_playwright() as p:
    browser = p.chromium.launch(args=["--no-sandbox"])
    context = browser.new_context(viewport={"width": 390, "height": 844}, service_workers="allow")
    initial_plan = context.request.get(BASE + "/api/v1/plan").json()
    first_exercise_name = initial_plan["days"][0]["exercises"][0]["name"]
    page = context.new_page()
    page.goto(BASE)
    page.get_by_role("button", name="Начать тренировку").wait_for()
    page.screenshot(path="/tmp/trainings-preview.png")
    page.evaluate("navigator.serviceWorker.ready")
    page.wait_for_function("!!navigator.serviceWorker.controller")
    context.set_offline(True)
    page.reload()
    page.get_by_role("button", name="Начать тренировку").click()
    page.get_by_label(f"{first_exercise_name} вес 1", exact=True).fill("40")
    page.get_by_role("button", name="Отметить подход 1", exact=True).first.click()
    page.reload()
    page.get_by_text("1 / 21 подходов").wait_for()
    page.on("dialog", lambda dialog: dialog.accept())
    page.get_by_role("button", name="Завершить тренировку").click()
    page.get_by_text("1 ожидают синхронизации", exact=False).wait_for()
    context.set_offline(False)
    page.get_by_role("button", name="Синхронизировать", exact=False).click()
    page.get_by_text("0 ожидают синхронизации", exact=False).wait_for()
    print("Browser smoke: offline reload, draft, completion and sync OK")
    browser.close()
