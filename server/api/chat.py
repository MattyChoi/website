"""Chat route: forwards website chat to the Qwen model on BigBox.

BigBox is reached over Tailscale (see LLM_BASE_URL in server/.env). The
backend owns the system prompt and the length caps, so visitors can't
change them, and lets only one reply generate at a time because BigBox
runs llama-server with a single slot.
"""

import asyncio
import json
import os

import httpx
from dotenv import load_dotenv
from fastapi import APIRouter
from fastapi.responses import StreamingResponse

from classes.llm import ChatRequest

router = APIRouter()

load_dotenv()

SYSTEM_PROMPT = (
    "You are the assistant on Matthew Choi's personal website, running on his "
    "own GPU at home. Be concise, friendly and accurate. If you don't know "
    "something, say so."
)

QUEUE_WAIT_SECONDS = 30
OFFLINE_MESSAGE = "BigBox is offline right now. Please try again later."
BUSY_MESSAGE = "The model is busy answering someone else. Please try again in a moment."
ERROR_MESSAGE = "Something went wrong talking to the model. Please try again."

# One generation at a time: BigBox's llama-server runs with PARALLEL=1.
gpu_lock = asyncio.Lock()


def _settings() -> tuple[str, dict[str, str]]:
    """Read settings at request time so .env changes need only a restart."""
    base_url = (os.getenv("LLM_BASE_URL") or "").rstrip("/")
    headers = {"Authorization": f"Bearer {os.getenv('LLM_API_KEY', 'sk-local')}"}
    return base_url, headers


@router.get("/chat/status")
async def chat_status():
    """Quick check the page uses to show BigBox as online or offline."""
    base_url, headers = _settings()
    if not base_url:
        return {"online": False}
    try:
        async with httpx.AsyncClient(timeout=3) as client:
            res = await client.get(f"{base_url}/models", headers=headers)
        return {"online": res.status_code == 200}
    except httpx.HTTPError:
        return {"online": False}


@router.post("/chat")
async def chat(req: ChatRequest):
    base_url, headers = _settings()
    body = {
        "model": os.getenv("LLM_MODEL", ""),
        "stream": True,
        "max_tokens": int(os.getenv("LLM_MAX_TOKENS") or 600),
        "chat_template_kwargs": {"enable_thinking": False},
        "messages": [{"role": "system", "content": SYSTEM_PROMPT}]
        + [m.model_dump() for m in req.messages],
    }

    async def generate():
        if not base_url:
            yield OFFLINE_MESSAGE
            return

        # The lock is taken inside the generator so it is always released,
        # even if the visitor closes the page before streaming starts.
        try:
            await asyncio.wait_for(gpu_lock.acquire(), timeout=QUEUE_WAIT_SECONDS)
        except asyncio.TimeoutError:
            yield BUSY_MESSAGE
            return

        try:
            timeout = httpx.Timeout(120, connect=5)
            async with httpx.AsyncClient(timeout=timeout) as client:
                async with client.stream(
                    "POST", f"{base_url}/chat/completions", json=body, headers=headers
                ) as res:
                    if res.status_code != 200:
                        yield ERROR_MESSAGE
                        return
                    async for line in res.aiter_lines():
                        if not line.startswith("data: ") or line == "data: [DONE]":
                            continue
                        try:
                            choices = json.loads(line[6:]).get("choices") or []
                        except json.JSONDecodeError:
                            continue
                        if not choices:
                            continue
                        text = (choices[0].get("delta") or {}).get("content")
                        if text:
                            yield text
        except (httpx.ConnectError, httpx.ConnectTimeout):
            yield OFFLINE_MESSAGE
        except httpx.HTTPError:
            yield "\n\n[" + ERROR_MESSAGE + "]"
        finally:
            gpu_lock.release()

    return StreamingResponse(
        generate(),
        media_type="text/plain; charset=utf-8",
        # Tell nginx not to buffer, so words reach the browser as they're generated.
        headers={"X-Accel-Buffering": "no", "Cache-Control": "no-cache"},
    )
