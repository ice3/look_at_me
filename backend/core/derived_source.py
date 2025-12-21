"""
Derived sources - virtual sources created by applying transformations to real sources.

A DerivedSource takes data from a parent source, applies a transformation pipeline,
and presents it as a new source. This allows multiple widgets to share the same
transformation without duplicating logic.

Constraints:
- A DerivedSource can ONLY reference an original source (not another DerivedSource)
- This prevents circular dependencies by design
"""

import json
import logging
import time
import uuid
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Optional

from .transformations.pipeline import TransformPipeline, TransformStep

logger = logging.getLogger(__name__)


@dataclass
class DerivedSource:
    """A virtual source created by transforming data from a parent source."""

    id: str
    name: str
    parent_source_id: str  # MUST be an original source, never a derived source
    transform_pipeline: TransformPipeline
    created_at: float = field(default_factory=time.time)
    last_error: Optional[str] = None  # Last transformation error message

    def to_dict(self) -> dict[str, Any]:
        """Convert to dictionary for API responses."""
        return {
            "id": self.id,
            "name": self.name,
            "parent_source_id": self.parent_source_id,
            "transform_pipeline": self.transform_pipeline.to_dict(),
            "created_at": self.created_at,
            "last_error": self.last_error,
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "DerivedSource":
        """Create from dictionary."""
        pipeline_data = data.get("transform_pipeline", {"steps": []})
        pipeline = TransformPipeline.from_dict(pipeline_data)

        return cls(
            id=data["id"],
            name=data["name"],
            parent_source_id=data["parent_source_id"],
            transform_pipeline=pipeline,
            created_at=data.get("created_at", time.time()),
            last_error=data.get("last_error"),
        )

    @classmethod
    def create(
        cls,
        name: str,
        parent_source_id: str,
        steps: list[dict[str, Any]],
    ) -> "DerivedSource":
        """Factory method to create a new DerivedSource with generated ID."""
        # Validate: parent_source_id must not be a derived source
        if parent_source_id.startswith("derived_"):
            raise ValueError(
                "parent_source_id must reference an original source, not a derived source"
            )

        pipeline_steps = [TransformStep.from_dict(s) for s in steps]
        pipeline = TransformPipeline(steps=pipeline_steps)

        return cls(
            id=f"derived_{uuid.uuid4().hex[:8]}",
            name=name,
            parent_source_id=parent_source_id,
            transform_pipeline=pipeline,
        )

    def set_error(self, error: str) -> None:
        """Set the last error message."""
        self.last_error = error

    def clear_error(self) -> None:
        """Clear the last error message."""
        self.last_error = None


class DerivedSourceRegistry:
    """
    Registry for derived sources.

    Provides lookup by ID and by parent source ID for efficient
    transformation processing.
    """

    def __init__(self, storage_path: Optional[Path] = None):
        """
        Initialize the registry.

        Args:
            storage_path: Path to JSON file for persistence. If None, in-memory only.
        """
        self._sources: dict[str, DerivedSource] = {}
        self._by_parent: dict[str, set[str]] = {}  # parent_id -> set of derived_ids
        self._storage_path = storage_path

        if storage_path:
            self.load()

    def register(self, source: DerivedSource) -> None:
        """
        Register a new derived source.

        Args:
            source: The DerivedSource to register

        Raises:
            ValueError: If parent_source_id references a derived source
        """
        # Validate: parent must not be a derived source
        if source.parent_source_id.startswith("derived_"):
            raise ValueError(
                "parent_source_id must reference an original source, not a derived source"
            )

        # Also check if parent is already registered as a derived source
        if source.parent_source_id in self._sources:
            raise ValueError(
                "parent_source_id must reference an original source, not a derived source"
            )

        self._sources[source.id] = source

        # Index by parent
        if source.parent_source_id not in self._by_parent:
            self._by_parent[source.parent_source_id] = set()
        self._by_parent[source.parent_source_id].add(source.id)

        self.save()
        logger.info(f"Registered derived source {source.id} from parent {source.parent_source_id}")

    def unregister(self, source_id: str) -> bool:
        """
        Remove a derived source.

        Args:
            source_id: The ID of the source to remove

        Returns:
            True if found and removed
        """
        source = self._sources.pop(source_id, None)
        if source is None:
            return False

        # Remove from parent index
        parent_set = self._by_parent.get(source.parent_source_id)
        if parent_set:
            parent_set.discard(source_id)
            if not parent_set:
                del self._by_parent[source.parent_source_id]

        self.save()
        logger.info(f"Unregistered derived source {source_id}")
        return True

    def get(self, source_id: str) -> Optional[DerivedSource]:
        """Get a derived source by ID."""
        return self._sources.get(source_id)

    def get_all(self) -> list[DerivedSource]:
        """Get all derived sources."""
        return list(self._sources.values())

    def get_by_parent(self, parent_source_id: str) -> list[DerivedSource]:
        """Get all derived sources that depend on a parent source."""
        derived_ids = self._by_parent.get(parent_source_id, set())
        return [self._sources[did] for did in derived_ids if did in self._sources]

    def update(self, source_id: str, updates: dict[str, Any]) -> Optional[DerivedSource]:
        """
        Update a derived source.

        Args:
            source_id: The ID of the source to update
            updates: Dictionary of fields to update (name, transform_pipeline)

        Returns:
            The updated source, or None if not found
        """
        source = self._sources.get(source_id)
        if source is None:
            return None

        if "name" in updates:
            source.name = updates["name"]

        if "transform_pipeline" in updates:
            pipeline_data = updates["transform_pipeline"]
            source.transform_pipeline = TransformPipeline.from_dict(pipeline_data)
            # Clear error when pipeline is updated
            source.clear_error()

        self.save()
        return source

    def save(self) -> None:
        """Save registry to disk."""
        if self._storage_path is None:
            return

        try:
            data = {
                "derived_sources": [s.to_dict() for s in self._sources.values()]
            }
            self._storage_path.parent.mkdir(parents=True, exist_ok=True)
            with open(self._storage_path, "w", encoding="utf-8") as f:
                json.dump(data, f, indent=2)
            logger.debug(f"Saved {len(self._sources)} derived sources to {self._storage_path}")
        except Exception as e:
            logger.error(f"Failed to save derived sources: {e}")

    def load(self) -> None:
        """Load registry from disk."""
        if self._storage_path is None or not self._storage_path.exists():
            return

        try:
            with open(self._storage_path, "r", encoding="utf-8") as f:
                data = json.load(f)

            self._sources.clear()
            self._by_parent.clear()

            for source_data in data.get("derived_sources", []):
                try:
                    source = DerivedSource.from_dict(source_data)
                    # Don't use register() to avoid re-saving during load
                    self._sources[source.id] = source
                    if source.parent_source_id not in self._by_parent:
                        self._by_parent[source.parent_source_id] = set()
                    self._by_parent[source.parent_source_id].add(source.id)
                except Exception as e:
                    logger.warning(f"Failed to load derived source: {e}")

            logger.info(f"Loaded {len(self._sources)} derived sources from {self._storage_path}")
        except Exception as e:
            logger.error(f"Failed to load derived sources: {e}")

    def is_derived_source(self, source_id: str) -> bool:
        """Check if a source ID is a derived source."""
        return source_id in self._sources or source_id.startswith("derived_")

    def __len__(self) -> int:
        return len(self._sources)

    def __contains__(self, source_id: str) -> bool:
        return source_id in self._sources
