"""Speech-to-text service using OpenAI Whisper."""

from openai import OpenAI

from app.core.config import settings


class SpeechTranscriptionError(Exception):
    pass


def transcribe_audio(audio_path: str) -> str:
    api_key = settings.openai_api_key.get_secret_value()

    if not api_key:
        raise SpeechTranscriptionError("OpenAI API key is not configured.")

    try:
        client = OpenAI(api_key=api_key)

        with open(audio_path, "rb") as audio_file:
            result = client.audio.transcriptions.create(
                model=settings.whisper_model,
                file=audio_file,
                response_format="text",
            )

        return str(result).strip()

    except Exception:
        raise SpeechTranscriptionError(
            "Audio transcription failed. Please try again."
        ) from None