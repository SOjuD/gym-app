"""Optional future AI boundary; no external calls are made by the MVP."""
from typing import Protocol
import httpx
import os

class LLMProvider(Protocol):
    async def generate(self, messages: list[dict]) -> str: ...

class DialProvider:
    async def generate(self, messages: list[dict]) -> str:
        async with httpx.AsyncClient(timeout=60) as client:
            response = await client.post(
                os.environ["LLM_BASE_URL"].rstrip("/") + "/openai/v1/chat/completions",
                headers={"api-key": os.environ["LLM_API_KEY"]},
                json={"model":os.environ["LLM_MODEL"],"messages":messages,"stream":False},
            )
            response.raise_for_status()
            return response.json()["choices"][0]["message"]["content"]
