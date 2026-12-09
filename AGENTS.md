# Trainings
- Keep the source workout plan unchanged unless explicitly requested.
- Keep provider-specific AI logic in backend/llm.py; no API secrets in frontend.
- Core workout workflows must work without the external LLM.
- Preserve historical records and idempotent workout submission.
- Run npm run build and python -m unittest discover -s backend before delivering changes.
- Do not expose this MVP publicly without authentication and HTTPS.
