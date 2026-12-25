import httpx

from app.core.config import settings


class ElevenLabsError(Exception):
    pass


def create_signed_url() -> str:
    api_key = settings.elevenlabs_api_key.get_secret_value()
    agent_id = settings.elevenlabs_agent_id

    if not api_key or not agent_id:
        raise ElevenLabsError("ElevenLabs configuration is missing.")

    try:
        response = httpx.get(
            "https://api.elevenlabs.io/v1/convai/conversation/get-signed-url",
            headers={"xi-api-key": api_key},
            params={"agent_id": agent_id},
            timeout=20,
        )

        response.raise_for_status()
        return response.json()["signed_url"]

    except httpx.HTTPStatusError as e:
        print("ElevenLabs status:", e.response.status_code)
        print("ElevenLabs response:", e.response.text)
        raise ElevenLabsError("ElevenLabs API request failed.") from None

    except Exception as e:
        print("ElevenLabs error:", repr(e))
        raise ElevenLabsError("Could not create an ElevenLabs voice session.") from None