"""
Main entry point for Look At Me backend server.

Usage:
    uvicorn backend.main:app --reload
    # or
    python -m backend.main
"""

import logging
from contextlib import asynccontextmanager
from dataclasses import dataclass
from functools import lru_cache

import uvicorn
from fastapi import FastAPI

from backend.adapters.fastapi_app import create_app
from backend.adapters.zmq_subscriber import ZMQSubscriber
from backend.config import Config, get_config, reset_config
from backend.core.dashboard import DashboardPersistence
from backend.core.data_store import DataStore
from backend.core.derived_source import DerivedSourceRegistry
from backend.core.source_registry import SourceRegistry

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)


@dataclass
class AppState:
    """Application state container."""

    data_store: DataStore
    source_registry: SourceRegistry
    zmq_subscriber: ZMQSubscriber
    dashboard_persistence: DashboardPersistence
    derived_registry: DerivedSourceRegistry


@lru_cache(maxsize=1)
def get_app_state() -> AppState:
    """Get or create the application state (singleton)."""
    config = get_config()

    # Create derived source registry with persistence
    derived_sources_path = config.dashboards_dir / "derived_sources.json"
    derived_registry = DerivedSourceRegistry(storage_path=derived_sources_path)

    data_store = DataStore(
        max_points=config.max_points_per_source,
        derived_registry=derived_registry,
    )
    source_registry = SourceRegistry()
    zmq_subscriber = ZMQSubscriber(
        config=config,
        data_store=data_store,
        source_registry=source_registry,
    )
    dashboard_persistence = DashboardPersistence(config.dashboards_dir)

    return AppState(
        data_store=data_store,
        source_registry=source_registry,
        zmq_subscriber=zmq_subscriber,
        dashboard_persistence=dashboard_persistence,
        derived_registry=derived_registry,
    )


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Manage application lifespan."""
    state = get_app_state()

    # Store in app state for access in routes
    app.state.data_store = state.data_store
    app.state.source_registry = state.source_registry
    app.state.zmq_subscriber = state.zmq_subscriber
    app.state.dashboard_persistence = state.dashboard_persistence
    app.state.derived_registry = state.derived_registry

    # Start ZMQ subscriber
    logger.info("Starting ZMQ subscriber...")
    await state.zmq_subscriber.start()

    yield

    # Cleanup
    logger.info("Stopping ZMQ subscriber...")
    await state.zmq_subscriber.stop()


def create_application() -> FastAPI:
    """Create the FastAPI application with lifespan."""
    state = get_app_state()

    app = create_app(
        data_store=state.data_store,
        source_registry=state.source_registry,
        dashboard_persistence=state.dashboard_persistence,
        derived_registry=state.derived_registry,
        zmq_subscriber=state.zmq_subscriber,
    )

    # Override lifespan
    app.router.lifespan_context = lifespan

    return app


# Create the app instance for uvicorn
app = create_application()


def run(
    host: str | None = None,
    port: int | None = None,
    reload: bool = False,
) -> None:
    """
    Run the server.

    Args:
        host: Host to bind to (default from config)
        port: Port to bind to (default from config)
        reload: Enable auto-reload for development
    """
    config = get_config()

    uvicorn.run(
        "backend.main:app",
        host=host or config.host,
        port=port or config.port,
        reload=reload,
        log_level="info",
    )


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Look At Me Server")
    parser.add_argument("--host", default=None, help="Host to bind to")
    parser.add_argument("--port", type=int, default=None, help="Port to bind to")
    parser.add_argument("--reload", action="store_true", help="Enable auto-reload")
    parser.add_argument(
        "--zmq-data",
        default=None,
        help="ZMQ data address (e.g., tcp://127.0.0.1:5556)",
    )
    parser.add_argument(
        "--zmq-command",
        default=None,
        help="ZMQ command address (e.g., tcp://127.0.0.1:5557)",
    )

    args = parser.parse_args()

    # Apply CLI overrides to config
    if args.zmq_data or args.zmq_command or args.host or args.port:
        # Reset cache to allow new config
        reset_config()
        get_app_state.cache_clear()

        # Create new config with overrides
        config = Config.load(
            cli_overrides={
                "zmq_data_address": args.zmq_data,
                "zmq_command_address": args.zmq_command,
                "host": args.host,
                "port": args.port,
            }
        )
        # Force the lru_cache to use this config
        # This is a bit hacky but works for CLI usage
        get_config.cache_clear()

    run(
        host=args.host,
        port=args.port,
        reload=args.reload,
    )
