"""
Data store for Look At Me - manages real-time data with circular buffer.

Implements the observer pattern for real-time notifications to SSE clients.
"""

import asyncio
import time
import uuid
from collections import deque
from dataclasses import dataclass, field
from typing import Any, Callable, Optional


@dataclass
class DataPoint:
    """A single data point received from a source."""

    timestamp: float
    source_id: str
    raw_data: Any
    transformed_data: Optional[Any] = None

    @classmethod
    def now(cls, source_id: str, raw_data: Any) -> "DataPoint":
        """Create a DataPoint with current timestamp."""
        return cls(
            timestamp=time.time(),
            source_id=source_id,
            raw_data=raw_data,
        )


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
    """

    def __init__(self, max_points: int = 10000):
        """
        Initialize the data store.

        Args:
            max_points: Maximum number of points to keep per source
        """
        self._max_points = max_points
        self._data: dict[str, deque[DataPoint]] = {}
        self._subscriptions: dict[str, Subscription] = {}
        self._source_subscriptions: dict[str, set[str]] = {}  # source_id -> set of subscription ids
        self._lock = asyncio.Lock()

    async def add(self, source_id: str, data: Any) -> DataPoint:
        """
        Add a new data point for a source.

        Args:
            source_id: The source identifier
            data: The raw data to store

        Returns:
            The created DataPoint
        """
        point = DataPoint.now(source_id, data)

        async with self._lock:
            if source_id not in self._data:
                self._data[source_id] = deque(maxlen=self._max_points)

            self._data[source_id].append(point)

        # Notify subscribers (outside the lock to avoid deadlocks)
        await self._notify_subscribers(source_id, point)

        return point

    async def add_point(self, point: DataPoint) -> DataPoint:
        """
        Add an existing DataPoint to the store.

        Args:
            point: The DataPoint to store

        Returns:
            The stored DataPoint
        """
        async with self._lock:
            if point.source_id not in self._data:
                self._data[point.source_id] = deque(maxlen=self._max_points)

            self._data[point.source_id].append(point)

        await self._notify_subscribers(point.source_id, point)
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
