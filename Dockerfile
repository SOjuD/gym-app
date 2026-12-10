FROM node:24-alpine AS frontend
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build
FROM python:3.12-slim
WORKDIR /app
COPY backend/requirements.txt /tmp/requirements.txt
RUN pip install --no-cache-dir -r /tmp/requirements.txt
COPY backend ./backend
COPY data/workout_plan.json data/exercise_catalog.json data/exercise_catalog.ru.json ./data/
COPY --from=frontend /app/frontend/dist ./frontend/dist
ENV TRAININGS_DATA=/var/lib/trainings
EXPOSE 8000
HEALTHCHECK --interval=10s --timeout=10s --start-period=20s --retries=5 CMD ["python", "-m", "backend.healthcheck"]
CMD ["uvicorn","backend.main:app","--host","0.0.0.0","--port","8000"]
