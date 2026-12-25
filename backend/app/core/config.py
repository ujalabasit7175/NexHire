
"""Central settings. All secrets come from environment variables / .env (never hard-coded)."""

from functools import lru_cache

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    environment: str = "development"
    database_url: SecretStr
    secret_key: SecretStr
    access_token_minutes: int = 30
    cors_origins: str = "http://localhost:5173"
    frontend_base_url: str = "http://localhost:5173"

    storage_dir: str = "./private_storage"
    max_upload_mb: int = 5
    max_files_per_upload: int = 20

    llm_provider: str = "mock"
    agent1_llm_provider: str = "mock"

    anthropic_api_key: SecretStr = SecretStr("")
    gemini_api_key: SecretStr = SecretStr("")
    llm_model: str = "claude-sonnet-5-5"

    openai_api_key: SecretStr = SecretStr("")
    whisper_model: str = "whisper-1"

    elevenlabs_api_key: SecretStr = SecretStr("")
    elevenlabs_agent_id: str = ""

    smtp_host: str = ""
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: SecretStr = SecretStr("")
    smtp_use_tls: bool = True
    email_from: str = "hr@example.com"
    meeting_link_base: str = "https://meet.jit.si"

    @property
    def is_production(self) -> bool:
        return self.environment.lower() == "production"

    @property
    def cors_list(self) -> list[str]:
        return [
            o.strip()
            for o in self.cors_origins.split(",")
            if o.strip() and o.strip() != "*"
        ]

    def validate_runtime(self) -> None:
        key = self.secret_key.get_secret_value()

        if len(key) < 32 or key.lower().startswith(
            ("change", "secret", "test")
        ):
            raise RuntimeError(
                "SECRET_KEY must be a random value of at least 32 characters."
            )

        if (
            self.llm_provider.lower() == "anthropic"
            and not self.anthropic_api_key.get_secret_value()
        ):
            raise RuntimeError(
                "LLM_PROVIDER=anthropic requires ANTHROPIC_API_KEY."
            )

        if (
            self.llm_provider.lower() == "gemini"
            and not self.gemini_api_key.get_secret_value()
        ):
            raise RuntimeError(
                "LLM_PROVIDER=gemini requires GEMINI_API_KEY."
            )


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
