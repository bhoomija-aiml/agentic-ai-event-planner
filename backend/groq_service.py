
import os
import json
import asyncio
import logging
import httpx

from dotenv import load_dotenv
from typing import AsyncGenerator

load_dotenv()

logger = logging.getLogger(__name__)

GROQ_MODEL = "openai/gpt-oss-120b"
GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions"


def get_headers():
    api_key = os.getenv("GROQ_API_KEY")

    if not api_key:
        raise RuntimeError("Groq API key is missing")

    return {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json"
    }


def create_payload(
    sys_prompt,
    user_prompt,
    max_tokens,
    streaming=False
):
    return {
        "model": GROQ_MODEL,
        "messages": [
            {
                "role": "system",
                "content": sys_prompt
            },
            {
                "role": "user",
                "content": user_prompt
            }
        ],
        "temperature": 0.6,
        "max_completion_tokens": max_tokens,
        "reasoning_effort": "low",
        "include_reasoning": False,
        "stream": streaming
    }


async def call_groq(
    sys_prompt,
    user_prompt,
    max_tokens=1000
):
    payload = create_payload(
        sys_prompt,
        user_prompt,
        max_tokens
    )

    async with httpx.AsyncClient(timeout=60.0) as client:

        for attempt in range(3):

            try:
                response = await client.post(
                    GROQ_API_URL,
                    headers=get_headers(),
                    json=payload
                )

                response.raise_for_status()

                data = response.json()

                return data["choices"][0]["message"]["content"]

            except httpx.HTTPStatusError as error:

                if error.response.status_code != 429 or attempt == 2:
                    raise

                wait = int(
                    error.response.headers.get("Retry-After", 10)
                )

                logger.warning(
                    "Groq rate limit reached. Retrying in %s seconds.",
                    wait
                )

                await asyncio.sleep(wait)


async def stream_groq(
    sys_prompt,
    user_prompt,
    max_tokens=900
) -> AsyncGenerator[str, None]:

    payload = create_payload(
        sys_prompt,
        user_prompt,
        max_tokens,
        streaming=True
    )

    async with httpx.AsyncClient(timeout=90.0) as client:

        for attempt in range(3):

            try:

                async with client.stream(
                    "POST",
                    GROQ_API_URL,
                    headers=get_headers(),
                    json=payload
                ) as response:

                    response.raise_for_status()

                    finish_reason = None

                    async for line in response.aiter_lines():

                        if not line.startswith("data: "):
                            continue

                        data = line[6:].strip()

                        if data == "[DONE]":
                            break

                        try:
                            parsed = json.loads(data)

                            choices = parsed.get("choices", [])

                            if not choices:
                                continue

                            choice = choices[0]

                            # Track why generation stopped
                            if choice.get("finish_reason"):
                                finish_reason = choice["finish_reason"]

                            content = choice.get(
                                "delta", {}
                            ).get("content", "")

                            if content:
                                yield content

                        except (
                            json.JSONDecodeError,
                            KeyError,
                            IndexError
                        ):
                            continue

                    logger.info(
                        "Groq stream finished. Reason: %s",
                        finish_reason
                    )

                    if finish_reason == "length":
                        logger.warning(
                            "Groq stopped because the token limit was reached."
                        )

                return

            except httpx.HTTPStatusError as error:

                if error.response.status_code != 429 or attempt == 2:
                    raise

                wait = int(
                    error.response.headers.get("Retry-After", 10)
                )

                logger.warning(
                    "Groq rate limit reached. Retrying in %s seconds.",
                    wait
                )

                await asyncio.sleep(wait)
