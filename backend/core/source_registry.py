"""
Source registry for Look At Me - tracks active data sources.
"""

import time
from dataclasses import dataclass, field
from enum import Enum
from typing import Any, Optional


class SourceType(str, Enum):
    """Types of data sources."""

    PYTHON_VAR = "python_var"
    CLI_WRAPPER = "cli_wrapper"
    PIPE = "pipe"
    CONTROL = "control"

    @classmethod
    def from_topic(cls, topic: str) -> "SourceType":
        """Determine source type from ZMQ topic."""
        if topic == "var":
            return cls.PYTHON_VAR
        elif topic.startswith("cli."):
            return cls.CLI_WRAPPER
        elif topic == "pipe":
            return cls.PIPE
        elif topic.startswith("control."):
            return cls.CONTROL
        return cls.PYTHON_VAR


@dataclass
class Source:
    """A registered data source."""

    id: str
    name: str
    type: SourceType
    zmq_topic: str
    metadata: dict[str, Any] = field(default_factory=dict)
    created_at: float = field(default_factory=time.time)
    last_seen: float = field(default_factory=time.time)

    def to_dict(self) -> dict[str, Any]:
        """Convert to dictionary for API responses."""
        return {
            "id": self.id,
            "name": self.name,
            "type": self.type.value,
            "zmq_topic": self.zmq_topic,
            "metadata": self.metadata,
            "created_at": self.created_at,
            "last_seen": self.last_seen,
        }


class SourceRegistry:
    """
    Registry of active data sources.

    Tracks sources that are sending data and their metadata.
    """

    def __init__(self, timeout_seconds: float = 60.0):
        """
        Initialize the registry.

        Args:
            timeout_seconds: Time after which a source is considered inactive
        """
        self._sources: dict[str, Source] = {}
        self._timeout = timeout_seconds

    def register(self, source: Source) -> None:
        """
        Register a new source or update an existing one.

        Args:
            source: The source to register
        """
        self._sources[source.id] = source

    def get(self, source_id: str) -> Optional[Source]:
        """
        Get a source by ID.

        Args:
            source_id: The source ID

        Returns:
            The Source or None if not found
        """
        return self._sources.get(source_id)

    def get_all(self) -> list[Source]:
        """Get all registered sources."""
        return list(self._sources.values())

    def get_active(self) -> list[Source]:
        """Get all sources that are still active (not timed out)."""
        now = time.time()
        return [
            source
            for source in self._sources.values()
            if now - source.last_seen < self._timeout
        ]

    def update_heartbeat(self, source_id: str) -> bool:
        """
        Update the last_seen timestamp for a source.

        Args:
            source_id: The source ID

        Returns:
            True if source was found and updated
        """
        source = self._sources.get(source_id)
        if source is None:
            return False

        source.last_seen = time.time()
        return True

    def get_or_create(
        self,
        source_id: str,
        name: Optional[str] = None,
        source_type: SourceType = SourceType.PYTHON_VAR,
        zmq_topic: str = "var",
        metadata: Optional[dict[str, Any]] = None,
    ) -> Source:
        """
        Get an existing source or create a new one.

        Args:
            source_id: The source ID
            name: Display name (defaults to source_id)
            source_type: Type of source
            zmq_topic: ZMQ topic for this source
            metadata: Additional metadata

        Returns:
            The existing or newly created Source
        """
        existing = self.get(source_id)
        if existing is not None:
            self.update_heartbeat(source_id)
            return existing

        source = Source(
            id=source_id,
            name=name or source_id,
            type=source_type,
            zmq_topic=zmq_topic,
            metadata=metadata or {},
        )
        self.register(source)
        return source

