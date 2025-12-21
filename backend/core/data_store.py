"""
Data store for Look At Me - manages real-time data with circular buffer.

Implements the observer pattern for real-time notifications to SSE clients.
"""

import asyncio
import logging
import time
import uuid
from collections import deque
from dataclasses import dataclass, field
from typing import Any, Callable, Optional, TYPE_CHECKING

if TYPE_CHECKING:
    from .derived_source import DerivedSourceRegistry

logger = logging.getLogger(__name__)


@dataclass
class DataPoint:
    """A single data point received from a source."""

    timestamp: float  # Original timestamp from producer
    source_id: str
    raw_data: Any
    received_at: float = 0.0  # When backend received the data
    processed_at: Optional[float] = None  # When transformation was applied (for derived sources)
    transformed_data: Optional[Any] = None

    @classmethod
    def now(cls, source_id: str, raw_data: Any, producer_timestamp: Optional[float] = None) -> "DataPoint":
        """Create a DataPoint with current timestamp."""
        now = time.time()
        return cls(
            timestamp=producer_timestamp or now,
            source_id=source_id,
            raw_data=raw_data,
            received_at=now,
        )

    @classmethod
    def from_parent(
        cls,
        parent: "DataPoint",
        derived_source_id: str,
        transformed_data: Any,
    ) -> "DataPoint":
        """Create a derived DataPoint from a parent point."""
        return cls(
            timestamp=parent.timestamp,  # Keep original timestamp
            source_id=derived_source_id,
            raw_data=transformed_data,  # Transformed data becomes raw_data for derived source
            received_at=parent.received_at,  # Keep original received time
            processed_at=time.time(),  # When transformation was applied
        )

    def to_dict(self) -> dict[str, Any]:
        """Convert to dictionary for API responses."""
        return {
            "source_id": self.source_id,
            "raw_data": self.raw_data,
            "timestamp": self.timestamp,
            "received_at": self.received_at,
            "processed_at": self.processed_at,
        }


@dataclass
class Subscription:
    """A subscription to data updates for a source."""

    id: str
    source_id: str
    callback: Callable[[DataPoint], None]
    queue: Optional[asyncio.Queue] = None


class DataStore:
    """
    Thread-safe data store with circular buffer per source.

    Features:
    - Circular buffer to limit memory usage
    - Observer pattern for real-time notifications
    - Async-friendly with optional queue-based subscriptions
    - Automatic processing of derived sources
    """

    def __init__(
        self,
        max_points: int = 10000,
        derived_registry: Optional["DerivedSourceRegistry"] = None,
    ):
        """
        Initialize the data store.

        Args:
            max_points: Maximum number of points to keep per source
            derived_registry: Registry of derived sources for automatic transformation
        """
        self._max_points = max_points
        self._data: dict[str, deque[DataPoint]] = {}
        self._subscriptions: dict[str, Subscription] = {}
        self._source_subscriptions: dict[str, set[str]] = {}  # source_id -> set of subscription ids
        self._lock = asyncio.Lock()
        self._derived_registry: Optional["DerivedSourceRegistry"] = derived_registry
        self._error_callbacks: list[Callable[[str, str], None]] = []  # (derived_source_id, error_msg)

    def set_derived_registry(self, registry: "DerivedSourceRegistry") -> None:
        """Set the derived source registry (for late binding)."""
        self._derived_registry = registry

    def on_derived_error(self, callback: Callable[[str, str], None]) -> None:
        """Register a callback for derived source transformation errors."""
        self._error_callbacks.append(callback)

    async def add(self, source_id: str, data: Any, producer_timestamp: Optional[float] = None) -> DataPoint:
        """
        Add a new data point for a source.

        Args:
            source_id: The source identifier
            data: The raw data to store
            producer_timestamp: Optional timestamp from the producer

        Returns:
            The created DataPoint
        """
        point = DataPoint.now(source_id, data, producer_timestamp)

        async with self._lock:
            if source_id not in self._data:
                self._data[source_id] = deque(maxlen=self._max_points)

            self._data[source_id].append(point)

        # Notify subscribers (outside the lock to avoid deadlocks)
        await self._notify_subscribers(source_id, point)

        # Process derived sources that depend on this source
        await self._process_derived_sources(point)

        return point

    async def _process_derived_sources(self, parent_point: DataPoint) -> None:
        """Process all derived sources that depend on the parent source."""
        if self._derived_registry is None:
            return

        derived_sources = self._derived_registry.get_by_parent(parent_point.source_id)
        if not derived_sources:
            return

        for derived in derived_sources:
            try:
                # Apply transformation pipeline
                transformed_data = derived.transform_pipeline.execute(parent_point.raw_data)

                # Create derived data point
                derived_point = DataPoint.from_parent(
                    parent_point,
                    derived.id,
                    transformed_data,
                )

                # Store the derived point
                async with self._lock:
                    if derived.id not in self._data:
                        self._data[derived.id] = deque(maxlen=self._max_points)
                    self._data[derived.id].append(derived_point)

                # Clear any previous error
                derived.clear_error()

                # Notify subscribers of the derived source
                await self._notify_subscribers(derived.id, derived_point)

            except Exception as e:
                error_msg = str(e)
                logger.warning(f"Transformation error for {derived.id}: {error_msg}")

                # Store error in derived source
                derived.set_error(error_msg)

                # Notify error callbacks
                for callback in self._error_callbacks:
                    try:
                        callback(derived.id, error_msg)
                    except Exception:
                        pass

    async def add_point(self, point: DataPoint) -> DataPoint:
        """
        Add an existing DataPoint to the store.

        Args:
            point: The DataPoint to store

        Returns:
            The stored DataPoint
        """
        # Ensure received_at is set
        if point.received_at == 0.0:
            point.received_at = time.time()

        async with self._lock:
            if point.source_id not in self._data:
                self._data[point.source_id] = deque(maxlen=self._max_points)

            self._data[point.source_id].append(point)

        await self._notify_subscribers(point.source_id, point)

        # Process derived sources that depend on this source
        await self._process_derived_sources(point)

        return point

    def get_latest(self, source_id: str, n: int = 1) -> list[DataPoint]:
        """
        Get the latest n data points for a source.

        Args:
            source_id: The source identifier
            n: Number of points to retrieve

        Returns:
            List of DataPoints (most recent last)
        """
        if source_id not in self._data:
            return []

        data = self._data[source_id]
        return list(data)[-n:]

    def get_all_sources(self) -> list[str]:
        """Get list of all source IDs with data."""
        return list(self._data.keys())

    def subscribe(
        self,
        source_id: str,
        callback: Optional[Callable[[DataPoint], None]] = None,
        queue: Optional[asyncio.Queue] = None,
    ) -> str:
        """
        Subscribe to data updates for a source.

        Either callback or queue must be provided.

        Args:
            source_id: The source to subscribe to
            callback: Callback function called on new data
            queue: Async queue to push new data to

        Returns:
            Subscription ID for unsubscribing
        """
        if callback is None and queue is None:
            raise ValueError("Either callback or queue must be provided")

        sub_id = str(uuid.uuid4())
        subscription = Subscription(
            id=sub_id,
            source_id=source_id,
            callback=callback or (lambda _: None),
            queue=queue,
        )

        self._subscriptions[sub_id] = subscription

        if source_id not in self._source_subscriptions:
            self._source_subscriptions[source_id] = set()
        self._source_subscriptions[source_id].add(sub_id)

        return sub_id

    def unsubscribe(self, subscription_id: str) -> bool:
        """
        Unsubscribe from data updates.

        Args:
            subscription_id: The subscription ID to remove

        Returns:
            True if subscription was found and removed
        """
        if subscription_id not in self._subscriptions:
            return False

        subscription = self._subscriptions.pop(subscription_id)
        source_subs = self._source_subscriptions.get(subscription.source_id, set())
        source_subs.discard(subscription_id)

        return True

    async def _notify_subscribers(self, source_id: str, point: DataPoint) -> None:
        """Notify all subscribers for a source about new data."""
        sub_ids = self._source_subscriptions.get(source_id, set())

        for sub_id in list(sub_ids):  # Copy to avoid modification during iteration
            subscription = self._subscriptions.get(sub_id)
            if subscription is None:
                continue

            # Queue-based notification (for async consumers)
            if subscription.queue is not None:
                try:
                    subscription.queue.put_nowait(point)
                except asyncio.QueueFull:
                    pass  # Drop if queue is full

            # Callback-based notification
            if subscription.callback:
                try:
                    result = subscription.callback(point)
                    if asyncio.iscoroutine(result):
                        await result
                except Exception:
                    pass  # Don't let subscriber errors break the store
