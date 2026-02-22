from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    lectures_folder: Path

    minio_root_user: str
    minio_root_password: str
    s3_host: str
    s3_bucket: str
    max_chunk_size: int
    chunk_overlap: int
    num_questions: int
    mistral_api_key: str
    mistral_model: str

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")


settings = Settings()
