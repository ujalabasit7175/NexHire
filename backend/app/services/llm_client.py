
"""LLM wrapper supporting Anthropic, Gemini, and mock mode."""

import json
import logging
import re
import time
from functools import lru_cache

import anthropic
from google import genai
from google.genai import types

from app.core.config import settings

log = logging.getLogger(__name__)


class LLMError(Exception):
    pass


def is_mock() -> bool:
    return settings.llm_provider.lower() not in ("anthropic", "gemini")


def untrusted(tag: str, text: str) -> str:
    safe = re.sub(
        rf"</?\s*{re.escape(tag)}\s*>",
        "",
        text,
        flags=re.I,
    )
    return f"<{tag}>\n{safe}\n</{tag}>"


@lru_cache
def _anthropic_client():
    return anthropic.Anthropic(
        api_key=settings.anthropic_api_key.get_secret_value(),
        timeout=60.0,
        max_retries=2,
    )


@lru_cache
def _gemini_client():
    return genai.Client(
        api_key=settings.gemini_api_key.get_secret_value(),
    )


def _generate_gemini(system: str, user: str, max_tokens: int) -> str:
    """Call Gemini and retry temporary server overload errors."""

    for attempt in range(3):
        try:
            resp = _gemini_client().models.generate_content(
                model=settings.llm_model,
                contents=user,
                config=types.GenerateContentConfig(
                    system_instruction=system,
                    response_mime_type="application/json",
                    max_output_tokens=max_tokens,
                    temperature=0.1,
                ),
            )

            response_text = resp.text or ""

            if not response_text.strip():
                raise LLMError(
                    "Gemini returned an empty response."
                )

            return response_text

        except Exception as exc:
            error = str(exc).upper()

            is_temporary = (
                "503" in error
                or "UNAVAILABLE" in error
                or "429" in error
                or "RESOURCE_EXHAUSTED" in error
            )

            if not is_temporary:
                raise

            if attempt == 2:
                raise

            wait_seconds = 2 ** (attempt + 1)

            log.warning(
                "Gemini temporarily unavailable. "
                "Retry %s/2 in %s seconds. Error: %s",
                attempt + 1,
                wait_seconds,
                str(exc),
            )

            time.sleep(wait_seconds)

    raise LLMError("Gemini request failed after retries.")


def complete_json(
    system: str,
    user: str,
    max_tokens: int = 2500,
) -> dict:
    """Generate and parse a JSON response from the configured LLM."""

    provider = settings.llm_provider.lower()

    try:
        if provider == "anthropic":

            resp = _anthropic_client().messages.create(
                model=settings.llm_model,
                max_tokens=max_tokens,
                system=system,
                messages=[
                    {
                        "role": "user",
                        "content": user,
                    }
                ],
            )

            response_text = "".join(
                block.text
                for block in resp.content
                if getattr(block, "type", "") == "text"
            )

        elif provider == "gemini":

            response_text = _generate_gemini(
                system=system,
                user=user,
                max_tokens=max_tokens,
            )

        else:
            raise LLMError(
                f"Unsupported LLM provider: {provider}"
            )

    except anthropic.APIError as exc:
        log.error(
            "Anthropic API error: status=%s, message=%s",
            getattr(exc, "status_code", None),
            str(exc),
        )
        raise LLMError(
            "The AI provider request failed."
        ) from None

    except LLMError:
        raise

    except Exception as exc:
        log.error(
            "%s API error: %s: %s",
            provider,
            type(exc).__name__,
            str(exc),
        )
        raise LLMError(
            "The AI provider request failed."
        ) from None

    # Extract the first JSON object from the response.
    match = re.search(
        r"\{.*\}",
        response_text,
        re.S,
    )

    if not match:
        log.error(
            "Provider returned no JSON object. Response: %s",
            response_text[:500],
        )
        raise LLMError(
            "The AI provider returned an unreadable answer."
        )

    try:
        data = json.loads(match.group(0))

    except json.JSONDecodeError:
        log.error(
            "Provider returned invalid JSON. Response: %s",
            response_text[:500],
        )
        raise LLMError(
            "The AI provider returned invalid JSON."
        ) from None

    if not isinstance(data, dict):
        raise LLMError(
            "The AI provider returned an unexpected structure."
        )

    return data
