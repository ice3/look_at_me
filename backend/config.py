"""
Configuration for Look At Me backend.

Config loading priority (highest to lowest):
1. CLI arguments (when using lookatme-server CLI)
2. Environment variables (LOOKATME_*)
3. .env file in current directory
4. ~/.lookatme.json config file
5. Default values
"""

import json
from functools import lru_cache
from pathlib import Path
from typing import Optional

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Config(BaseSettings):
    """Main configuration for Look At Me backend."""

    model_config = SettingsConfigDict(
        env_prefix="LOOKATME_",
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # ZMQ Configuration
    zmq_data_address: str = Field(
        default="tcp://127.0.0.1:5556",
        description="ZMQ address for receiving data (SUB socket)",
    )
    zmq_command_address: str = Field(
        default="tcp://127.0.0.1:5557",
        description="ZMQ address for sending commands (PUB socket)",
    )
    zmq_bind: bool = Field(
        default=True,
        description="Whether to bind (server) or connect (client) the ZMQ sockets",
    )

    # Server Configuration
    host: str = Field(default="0.0.0.0", description="HTTP server host")
    port: int = Field(default=8080, description="HTTP server port")

    # Storage Configuration
    dashboards_dir: Path = Field(
        default=Path("./dashboards"),
        description="Directory to store dashboard JSON files",
    )

    # Data Configuration
    max_points_per_source: int = Field(
        default=10000,
        description="Maximum number of data points to keep per source",
    )

    # SSE Configuration
    sse_ping_interval: int = Field(
        default=30,
        description="Interval in seconds between SSE ping events",
    )

    @field_validator("dashboards_dir", mode="before")
    @classmethod
    def ensure_path(cls, v: str | Path) -> Path:
        """Convert string to Path and ensure it exists."""
        path = Path(v) if isinstance(v, str) else v
        path.mkdir(parents=True, exist_ok=True)
        return path

    @classmethod
    def load(cls, cli_overrides: Optional[dict] = None) -> "Config":
        """
        Load configuration with proper priority.

        Args:
            cli_overrides: Optional dict of CLI argument overrides

        Returns:
            Config instance with merged settings
        """
        # First, try to load from ~/.lookatme.json
        home_config_path = Path.home() / ".lookatme.json"
        home_config = {}
        if home_config_path.exists():
            try:
                with open(home_config_path) as f:
                    home_config = json.load(f)
            except (json.JSONDecodeError, OSError):
                pass  # Ignore invalid config files

        # Merge: home_config < env vars < cli_overrides
        # BaseSettings handles env vars automatically
        merged = {**home_config}
        if cli_overrides:
            merged.update({k: v for k, v in cli_overrides.items() if v is not None})

        return cls(**merged)


@lru_cache(maxsize=1)
def get_config() -> Config:
    """Get the global config instance (cached)."""
    return Config.load()


def reset_config() -> None:
    """Reset the config cache (useful for testing)."""
    get_config.cache_clear()
