import os

from playwright.sync_api import expect, sync_playwright

BASE = os.getenv("TRAININGS_TEST_URL", "http://127.0.0.1:8000")

with sync_playwright() as p:
    browser = p.chromium.launch()
    context = browser.new_context(viewport={"width": 390, "height": 844})
    initial_plan = context.request.get(BASE + "/api/v1/plan").json()
    assert initial_plan["version"] == 1
    assert context.request.get(BASE + "/api/v1/workouts").json() == []
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("dialog", lambda dialog: dialog.accept())
    page.goto(BASE)
    page.get_by_role("button", name="Начать тренировку", exact=False).click()
    page.get_by_role("button", name="Отметить подход 1", exact=True).first.click()
    page.locator("nav").get_by_role("button", name="План").click()
    page.get_by_role("button", name="Редактировать план").click()
    page.get_by_label("Название дня 1", exact=True).fill("Верх тела")
    page.get_by_role("button", name="Заменить", exact=True).first.click()
    search = page.get_by_role("searchbox")
    search.fill("жим гантелей лёжа")
    expect(page.locator(".catalog-item")).not_to_have_count(0)
    item = page.locator(".catalog-item").filter(has_text="Жим гантелей лёжа нейтральным хватом")
    item.get_by_role("button", name="Выбрать", exact=True).click()
    page.get_by_role("button", name="+ Добавить день", exact=True).click()
    page.get_by_label("Название дня 4", exact=True).fill("Мой день")
    page.get_by_role("button", name="+ Добавить упражнение", exact=True).last.click()
    page.get_by_role("button", name="+ Создать своё упражнение").click()
    page.get_by_label("Название упражнения", exact=True).fill("Моё тестовое упражнение")
    page.get_by_label("Мышцы через запятую").fill("Грудь")
    page.get_by_label("Техника", exact=True).fill("Плавное движение.")
    page.get_by_role("button", name="Создать и добавить").click()
    expect(page.get_by_role("dialog")).not_to_be_visible()
    page.get_by_role("button", name="Поднять день 4", exact=True).click()

    def fail_save(route):
        if route.request.method == "PUT":
            route.abort()
        else:
            route.continue_()

    page.route("**/api/v1/plan", fail_save)
    page.get_by_role("button", name="Сохранить план", exact=True).click()
    expect(page.get_by_role("alert")).to_contain_text("Изменения не сохранены")
    expect(page.get_by_label("Название дня 1", exact=True)).to_have_value("Верх тела")
    page.unroute("**/api/v1/plan", fail_save)
    page.get_by_role("button", name="Сохранить план", exact=True).click()
    expect(page.get_by_role("button", name="Мой день", exact=True)).to_be_visible()
    updated = context.request.get(BASE + "/api/v1/plan").json()
    assert updated["version"] == initial_plan["version"] + 1
    assert [d["name"] for d in updated["days"]] == ["Верх тела", "Спина", "Мой день", "Ноги"]
    page.reload()
    expect(page.get_by_text("1 / 21 подходов")).to_be_visible()
    expect(page.get_by_role("heading", name="Грудь и плечи", exact=True)).to_be_visible()
    page.get_by_role("button", name="Завершить тренировку", exact=True).click()
    expect(page.get_by_text("0 ожидают синхронизации", exact=False)).to_be_visible()
    saved = context.request.get(BASE + "/api/v1/workouts").json()[0]
    assert saved["planVersion"] == initial_plan["version"]
    assert saved["daySnapshot"] == initial_plan["days"][0]
    page.locator("nav").get_by_role("button", name="План").click()
    for width in (320, 390, 430):
        page.set_viewport_size({"width": width, "height": 844})
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    page.get_by_role("button", name="Редактировать план").click()
    for width in (320, 390, 430):
        page.set_viewport_size({"width": width, "height": 844})
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    assert not errors, errors
    print(
        "Editor smoke: catalog replacement, custom exercise, day order, failed save/retry, reload, saved workout snapshot and mobile widths OK"
    )
    browser.close()
