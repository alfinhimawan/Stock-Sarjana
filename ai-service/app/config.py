"""Configuration settings for StokSarjana AI Service."""

from pathlib import Path
from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Environment-backed service settings."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    ai_service_api_key: str = "dev-secret-key"

    default_vision_provider: str = "huggingface"
    vision_fallback_order: str = "huggingface,gemini,groq"

    groq_api_keys: str = ""
    groq_vision_model: str = "meta-llama/llama-4-scout-17b-16e-instruct"

    gemini_api_keys: str = ""
    gemini_model: str = "gemini-2.5-flash"

    hf_api_token: str = ""
    hf_vision_model: str = "Qwen/Qwen3-VL-8B-Instruct"

    model_artifact_path: str = str(
        Path(__file__).resolve().parent.parent / "artifacts" / "forecast_model.joblib"
    )
    vision_timeout_seconds: float = 18.0

    @staticmethod
    def parse_keys(raw: str) -> list[str]:
        """Split comma-separated API keys, stripping whitespace and blanks."""
        return [k.strip() for k in raw.split(",") if k.strip()]

    @property
    def fallback_providers(self) -> list[str]:
        """Ordered list of configured fallback providers."""
        return [p.strip().lower() for p in self.vision_fallback_order.split(",") if p.strip()]


@lru_cache
def get_settings() -> Settings:
    """Return cached Settings instance."""
    return Settings()
