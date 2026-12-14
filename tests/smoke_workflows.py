import json
import os
import re
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

BASE = os.getenv("TRAININGS_TEST_URL", "http://127.0.0.1:8000")

with sync_playwright() as p:
    browser = p.chromium.launch()
    context = browser.new_context(viewport={"width": 390, "height": 844})
    initial_plan = context.request.get(BASE + "/api/v1/plan").json()
    assert initial_plan["version"] == 2
    first_exercise_name = initial_plan["days"][0]["exercises"][0]["name"]
    assert context.request.get(BASE + "/api/v1/workouts").json() == []
    page = context.new_page()
    page.route(re.compile(r"^https://"), lambda route: route.abort())
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("dialog", lambda dialog: dialog.accept())
    page.goto(BASE)
    page.get_by_role("button", name="Начать тренировку", exact=False).wait_for()
    page.locator("nav").get_by_role("button", name="История").click()
    expect(page.get_by_text("Здесь появятся завершённые тренировки.")).to_be_visible()
    page.locator("nav").get_by_role("button", name="Тренировка").click()
    page.get_by_role("button", name="Выбрать день", exact=True).click()
    page.get_by_role("button", name="Редактировать план", exact=True).click()
    for index, name in enumerate(["Грудь и плечи", "Спина", "Ноги"], 1):
        page.get_by_role("button", name=f"Свернуть день {index}: {name}", exact=True).click()
    page.get_by_role("button", name="Опустить день 1", exact=True).click()
    expect(
        page.get_by_role("button", name="Развернуть день 2: Грудь и плечи", exact=True)
    ).to_be_visible()
    page.get_by_role("button", name="Поднять день 2", exact=True).click()
    page.get_by_role("button", name="Развернуть день 1: Грудь и плечи", exact=True).click()
    page.get_by_label("Название дня 1", exact=True).fill("Проверка")
    page.locator(".target").first.get_by_label("Подходы", exact=True).fill("5")
    page.get_by_role("button", name="Свернуть день 1: Проверка", exact=True).click()
    page.get_by_role("button", name="Развернуть день 1: Проверка", exact=True).click()
    expect(page.get_by_label("Название дня 1", exact=True)).to_have_value("Проверка")
    expect(page.locator(".target").first.get_by_label("Подходы", exact=True)).to_have_value("5")
    page.get_by_label("Название дня 1", exact=True).fill("")
    page.get_by_role("button", name="Свернуть день 1: ", exact=True).click()
    page.get_by_role("button", name="Сохранить план", exact=True).click()
    expect(page.get_by_label("Название дня 1", exact=True)).to_be_visible()
    page.get_by_label("Название дня 1", exact=True).fill("Грудь и плечи")
    page.get_by_role("button", name="Заменить", exact=True).first.click()
    page.get_by_role("searchbox").fill("bench press")
    expect(page.locator(".catalog-item")).not_to_have_count(0)
    expect(page.get_by_text("Загрузка каталога…")).not_to_be_visible()
    page.get_by_role("button", name="+ Создать своё упражнение", exact=True).click()
    page.get_by_role("button", name="К каталогу", exact=True).click()
    page.get_by_role("button", name="Закрыть каталог", exact=True).click()
    page.get_by_label("Название дня 1", exact=True).fill("Несохранённое название")
    page.get_by_role("button", name="Отмена", exact=True).click()
    unchanged_plan = context.request.get(BASE + "/api/v1/plan").json()
    assert unchanged_plan["version"] == initial_plan["version"]
    assert unchanged_plan["days"][0]["name"] == "Грудь и плечи"
    assert unchanged_plan["days"][0]["exercises"][0]["sets"] == 3
    page.get_by_role("button", name="Начать тренировку", exact=False).click()
    page.get_by_label(f"{first_exercise_name} вес 1", exact=True).fill("40")
    page.get_by_label(f"{first_exercise_name} повторения 1", exact=True).fill("0")
    expect(page.get_by_role("button", name="Отметить подход 1", exact=True).first).to_be_disabled()
    page.get_by_label(f"{first_exercise_name} повторения 1", exact=True).fill("8")
    page.get_by_role("button", name="Отметить подход 1", exact=True).first.click()
    expect(page.locator(".timer")).to_be_visible()
    page.get_by_placeholder("Заметки, дискомфорт, восстановление", exact=True).fill("Хорошо")
    page.locator("nav").get_by_role("button", name="История").click()
    page.locator("nav").get_by_role("button", name="Тренировка").click()
    expect(page.get_by_label(f"{first_exercise_name} вес 1", exact=True)).to_have_value("40")
    page.reload()
    expect(page.get_by_text("1 / 21 подходов")).to_be_visible()
    expect(
        page.get_by_placeholder("Заметки, дискомфорт, восстановление", exact=True)
    ).to_have_value("Хорошо")
    expect(page.locator(".timer")).to_be_visible()
    page.get_by_role("button", name="Закрыть", exact=True).click()
    expect(page.locator(".timer")).not_to_be_visible()
    page.get_by_role("button", name="Завершить тренировку", exact=True).click()
    expect(page.get_by_text("1 тренировок · 0 ожидают синхронизации")).to_be_visible()
    with page.expect_download() as download:
        page.get_by_role("button", name="Экспорт JSON", exact=True).click()
    exported = json.loads(Path(download.value.path()).read_text())
    assert exported[0]["sets"][0]["weight"] == 40
    assert exported[0]["feedback"] == "Хорошо"
    page.locator("nav").get_by_role("button", name="План").click()
    page.get_by_role("button", name="Начать тренировку", exact=False).click()
    expect(page.get_by_label(f"{first_exercise_name} вес 1", exact=True)).to_have_value("40")
    page.get_by_role("button", name="Отменить тренировку", exact=True).click()
    for width in (320, 390, 430):
        page.set_viewport_size({"width": width, "height": 844})
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    assert not errors, errors
    print(
        "Workflow smoke: day disclosure, validation, catalog, draft, timer, export and mobile widths OK"
    )
    browser.close()
