from pathlib import Path
from dotenv import load_dotenv
import os

load_dotenv()


class Settings:
    app_name: str = os.getenv("APP_NAME", "Forge Habit OS API")
    app_env: str = os.getenv("APP_ENV", "development")
    app_secret: str = os.getenv("APP_SECRET", "change-me")
    access_token_expire_minutes: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "120"))
    database_url: str = os.getenv("DATABASE_URL", "sqlite:///./forge.db")
    auto_create_tables: bool = os.getenv("AUTO_CREATE_TABLES", "true").lower() == "true"
    cors_origins: list[str] = [o.strip() for o in os.getenv("CORS_ORIGINS", "*").split(",") if o.strip()]

    firebase_project_id: str = os.getenv("FIREBASE_PROJECT_ID", "")
    firebase_credentials_path: str = os.getenv("FIREBASE_CREDENTIALS_PATH", "")
    allow_insecure_dev_auth: bool = os.getenv("ALLOW_INSECURE_DEV_AUTH", "false").lower() == "true"

    google_client_id: str = os.getenv("GOOGLE_CLIENT_ID", "")
    google_client_secret: str = os.getenv("GOOGLE_CLIENT_SECRET", "")
    google_redirect_uri: str = os.getenv("GOOGLE_REDIRECT_URI", "")
    google_encryption_key: str = os.getenv("GOOGLE_ENCRYPTION_KEY", "replace-me")

    openai_api_key: str = os.getenv("OPENAI_API_KEY", "")
    openai_chat_model: str = os.getenv("OPENAI_CHAT_MODEL", "gpt-4.1-mini")
    openai_embedding_model: str = os.getenv("OPENAI_EMBEDDING_MODEL", "text-embedding-3-small")
    rag_top_k: int = int(os.getenv("RAG_TOP_K", "4"))

    @property
    def project_root(self) -> Path:
        return Path(__file__).resolve().parents[3]


settings = Settings()
