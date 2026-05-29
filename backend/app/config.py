from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    database_url: str = "sqlite:///./ontobase.db"
    redis_url: str = "redis://localhost:6379/0"
    secret_key: str = "dev-secret-key"
    encryption_key: str = ""
    first_admin_user: str = "admin"
    first_admin_password: str = "changeme123"
    uploads_dir: str = "./uploads"
    access_token_expire_minutes: int = 1440  # 24h
    allowed_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    model_config = {"env_file": ".env"}

settings = Settings()
