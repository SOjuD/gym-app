# Trainings · Sweet Home (MVP)

Мобильный React/TypeScript PWA + FastAPI + SQLite. Включён исходный workout_plan.json (19 упражнений, 57 подходов).

## Запуск локально
Требования: Node.js 24, Python 3.12.
```bash
python -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
cd frontend
npm ci
npm run build
cd ..
uvicorn backend.main:app --host 127.0.0.1 --port 8000
```
Открой http://localhost:8000. Для разработки: отдельно uvicorn на 8000 и npm run dev в frontend.

## Docker
```bash
cp .env.example .env
docker compose up -d --build
```
Порт по умолчанию слушает только loopback. SQLite сохраняется в Docker volume trainings-data. Для iPhone настрой приватный HTTPS reverse proxy и VPN, например WireGuard, затем Safari → Поделиться → На экран «Домой». Не публикуй приложение напрямую в интернете: MVP не имеет пользовательской авторизации. Ограничь доступ VPN/прокси, включая API.

## Что работает
- Push/Pull/Legs, детали упражнений, исходные ссылки на фото, техника.
- Запись веса и повторений, отметки подходов, таймер отдыха, черновик.
- История, предыдущие веса, экспорт JSON, очередь синхронизации с идемпотентной записью.
- Offline: Service Worker кэширует оболочку, localStorage хранит план, черновик и очередь. Первый запуск должен быть онлайн; дождись загрузки, затем открой приложение повторно. Фото внешние, доступны офлайн лишь если успешно загрузились и закэшировались; не гарантируется доступность URL. Данные браузера могут быть удалены ОС, регулярно синхронизируй.
- SQLite хранит завершённые тренировки; сделай резервную копию БД через SQLite backup API либо после остановки сервиса.

## Интеграции
- GET /api/v1/integrations/ha/status — следующая тренировка по циклу и число завершённых тренировок. Пример REST sensor в infrastructure/home-assistant.yaml. Уведомления и геозоны ещё не настроены.
- backend/llm.py — контракт LLMProvider и реализация DialProvider для DIAL Core Chat Completions. Не вызвана из UI; требуется проверить URL/deployment/key на твоём endpoint. В дальнейшем добавить AI Coach, согласие на передачу данных и валидируемые предложения. Не передавай личные или корпоративно чувствительные данные внешней модели без разрешения.
- План пока статический; для замены JSON нужно обновить data/workout_plan.json и перезапустить сервис. Версионирование, расширенный импорт, IndexedDB, авторизация и аналитика — следующие этапы.

## Тесты
```bash
python -m unittest discover -s backend
cd frontend && npm run build
```

Для browser smoke test: установи `playwright` и браузер (`python -m playwright install chromium`), запусти сервер с отдельной тестовой БД (`TRAININGS_DATA=/tmp/trainings-test uvicorn backend.main:app`), затем `python tests/smoke.py`. Тест создаёт демонстрационную тренировку.
