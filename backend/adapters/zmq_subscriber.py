"""
ZMQ Subscriber for Look At Me - receives data from SDK and CLI tools.

Handles bidirectional communication:
- SUB socket on :5556 for receiving data
- PUB socket on :5557 for sending control commands
"""

import asyncio
import json
import logging
from typing import Any, Optional

import zmq
import zmq.asyncio

from backend.config import Config
from backend.core.data_store import DataPoint, DataStore
from backend.core.source_registry import SourceRegistry, SourceType

logger = logging.getLogger(__name__)


class ZMQSubscriber:
    """
    Async ZMQ subscriber for receiving data and sending commands.

    Features:
    - Receives data from SDK, CLI wrapper, and pipes
    - Auto-registers new sources
    - Publishes control commands to SDK clients
    """

    def __init__(
        self,
        config: Config,
        data_store: DataStore,
        source_registry: SourceRegistry,
    ):
        """
        Initialize the ZMQ subscriber.

        Args:
            config: Application configuration
            data_store: DataStore instance for storing received data
            source_registry: SourceRegistry for tracking sources
        """
        self._config = config
        self._data_store = data_store
        self._source_registry = source_registry

        self._context: Optional[zmq.asyncio.Context] = None
        self._sub_socket: Optional[zmq.asyncio.Socket] = None
        self._pub_socket: Optional[zmq.asyncio.Socket] = None
        self._running = False
        self._task: Optional[asyncio.Task] = None

    async def start(self) -> None:
        """Start the ZMQ subscriber."""
        if self._running:
            return

        self._context = zmq.asyncio.Context()

        # SUB socket for receiving data
        self._sub_socket = self._context.socket(zmq.SUB)
        self._sub_socket.setsockopt(zmq.LINGER, 0)  # Don't block on close
        if self._config.zmq_bind:
            self._sub_socket.bind(self._config.zmq_data_address)
            logger.info(f"ZMQ SUB bound to {self._config.zmq_data_address}")
        else:
            self._sub_socket.connect(self._config.zmq_data_address)
            logger.info(f"ZMQ SUB connected to {self._config.zmq_data_address}")

        # Subscribe to all topics
        self._sub_socket.setsockopt_string(zmq.SUBSCRIBE, "")

        # PUB socket for sending commands
        self._pub_socket = self._context.socket(zmq.PUB)
        self._pub_socket.setsockopt(zmq.LINGER, 0)  # Don't block on close
        if self._config.zmq_bind:
            self._pub_socket.bind(self._config.zmq_command_address)
            logger.info(f"ZMQ PUB bound to {self._config.zmq_command_address}")
        else:
            self._pub_socket.connect(self._config.zmq_command_address)
            logger.info(f"ZMQ PUB connected to {self._config.zmq_command_address}")

        self._running = True
        self._task = asyncio.create_task(self._receive_loop())

    async def stop(self) -> None:
        """Stop the ZMQ subscriber."""
        self._running = False

        if self._task is not None:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
            self._task = None

        if self._sub_socket is not None:
            self._sub_socket.close()
            self._sub_socket = None

        if self._pub_socket is not None:
            self._pub_socket.close()
            self._pub_socket = None

        if self._context is not None:
            self._context.term()
            self._context = None

    async def _receive_loop(self) -> None:
        """Main receive loop."""
        while self._running and self._sub_socket is not None:
            try:
                # Use poll with timeout to allow graceful shutdown
                if await self._sub_socket.poll(timeout=100):
                    parts = await self._sub_socket.recv_multipart()
                    await self._handle_message(parts)

            except zmq.ZMQError as e:
                if self._running:
                    logger.error(f"ZMQ error: {e}")
                break
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.exception(f"Error in receive loop: {e}")

    async def _handle_message(self, parts: list[bytes]) -> None:
        """Handle a received ZMQ message."""
        if len(parts) < 2:
            logger.warning(f"Invalid message format: {parts}")
            return

        topic = parts[0].decode("utf-8")
        try:
            payload = json.loads(parts[1].decode("utf-8"))
        except json.JSONDecodeError as e:
            logger.warning(f"Invalid JSON payload: {e}")
            return

        # Route based on topic
        if topic == "var":
            await self._handle_var(payload)
        elif topic.startswith("cli."):
            await self._handle_cli(topic, payload)
        elif topic == "pipe":
            await self._handle_pipe(payload)
        elif topic == "control.register":
            await self._handle_control_register(payload)
        else:
            logger.debug(f"Unknown topic: {topic}")

    async def _handle_var(self, payload: dict[str, Any]) -> None:
        """Handle a variable data message."""
        source_id = payload.get("source_id") or payload.get("name")
        if not source_id:
            return

        # Register or update source
        self._source_registry.get_or_create(
            source_id=source_id,
            name=payload.get("name", source_id),
            source_type=SourceType.PYTHON_VAR,
            zmq_topic="var",
            metadata=payload.get("metadata", {}),
        )

        # Store data
        point = DataPoint(
            timestamp=payload.get("timestamp", 0),
            source_id=source_id,
            raw_data=payload.get("data"),
        )
        await self._data_store.add_point(point)

    async def _handle_cli(self, topic: str, payload: dict[str, Any]) -> None:
        """Handle CLI wrapper messages."""
        source_id = payload.get("source_id")
        if not source_id:
            return

        # Register or update source
        self._source_registry.get_or_create(
            source_id=source_id,
            name=payload.get("name", source_id),
            source_type=SourceType.CLI_WRAPPER,
            zmq_topic=topic,
            metadata={
                "command": payload.get("command"),
                "pid": payload.get("pid"),
                "stream": payload.get("stream"),
            },
        )

        # Handle different CLI events
        if topic in ("cli.stdout", "cli.stderr"):
            point = DataPoint(
                timestamp=payload.get("timestamp", 0),
                source_id=source_id,
                raw_data=payload.get("data"),
            )
            await self._data_store.add_point(point)
        elif topic == "cli.exit":
            # Update metadata with exit code
            source = self._source_registry.get(source_id)
            if source:
                source.metadata["exit_code"] = payload.get("exit_code")

    async def _handle_pipe(self, payload: dict[str, Any]) -> None:
        """Handle pipe data messages."""
        source_id = payload.get("source_id")
        if not source_id:
            return

        # Register or update source
        self._source_registry.get_or_create(
            source_id=source_id,
            name=source_id,
            source_type=SourceType.PIPE,
            zmq_topic="pipe",
        )

        # Store data
        point = DataPoint(
            timestamp=payload.get("timestamp", 0),
            source_id=source_id,
            raw_data=payload.get("data"),
        )
        await self._data_store.add_point(point)

    async def _handle_control_register(self, payload: dict[str, Any]) -> None:
        """Handle control registration messages."""
        control_id = payload.get("control_id")
        if not control_id:
            return

        source_id = payload.get("source_id", f"control_{control_id}")

        # Register as a control source
        self._source_registry.get_or_create(
            source_id=source_id,
            name=control_id,
            source_type=SourceType.CONTROL,
            zmq_topic="control.register",
            metadata={
                "control_id": control_id,
                "widget": payload.get("widget"),
                "default": payload.get("default"),
                "value": payload.get("value"),
                "options": payload.get("options", {}),
            },
        )

        logger.info(f"Registered control: {control_id}")

    async def send_control_update(
        self,
        control_id: str,
        value: Any,
    ) -> None:
        """
        Send a control update to SDK clients.

        Args:
            control_id: The control identifier
            value: The new value
        """
        if self._pub_socket is None:
            logger.warning("PUB socket not initialized")
            return

        payload = {
            "control_id": control_id,
            "value": value,
            "timestamp": asyncio.get_event_loop().time(),
        }

        topic = b"control.update"
        message = json.dumps(payload).encode("utf-8")

        await self._pub_socket.send_multipart([topic, message])
        logger.debug(f"Sent control update: {control_id} = {value}")
