"""
Look At Me SDK - Send data to the Look At Me server for visualization.

Usage:
    from look_at_me import send, control

    # Send data for visualization
    send("temperature", 25.5)
    send("position", {"x": 100, "y": 200})

    # Create a controllable variable (bidirectional)
    gain = control("gain", default=1.0, widget="slider", min=0.0, max=10.0)
    print(gain.value)  # Value updated from frontend
"""

import atexit
import json
import os
import threading
import time
from pathlib import Path
from typing import Any, Optional

import zmq


class _Client:
    """Internal client managing ZMQ connections."""

    _instance: Optional["_Client"] = None
    _lock = threading.Lock()

    def __new__(cls) -> "_Client":
        if cls._instance is None:
            with cls._lock:
                if cls._instance is None:
                    cls._instance = super().__new__(cls)
                    cls._instance._initialized = False
        return cls._instance

    def __init__(self) -> None:
        if self._initialized:
            return

        self._config = self._load_config()
        self._context: Optional[zmq.Context] = None
        self._pub_socket: Optional[zmq.Socket] = None
        self._sub_socket: Optional[zmq.Socket] = None
        self._sub_thread: Optional[threading.Thread] = None
        self._running = False
        self._controls: dict[str, "Control"] = {}
        self._socket_lock = threading.Lock()
        self._initialized = True

        atexit.register(self.cleanup)

    @staticmethod
    def _load_config() -> dict:
        """Load configuration with priority: env > file > defaults."""
        config = {
            "data_address": "tcp://127.0.0.1:5556",
            "command_address": "tcp://127.0.0.1:5557",
        }

        # Try to load from ~/.lookatme.json
        config_path = Path.home() / ".lookatme.json"
        if config_path.exists():
            try:
                with open(config_path) as f:
                    file_config = json.load(f)
                    if "server" in file_config:
                        config["data_address"] = file_config["server"]
                    if "command_server" in file_config:
                        config["command_address"] = file_config["command_server"]
            except (json.JSONDecodeError, OSError):
                pass

        # Environment variables override
        if env_addr := os.environ.get("LOOKATME_SERVER"):
            config["data_address"] = env_addr
        if env_cmd := os.environ.get("LOOKATME_COMMAND_SERVER"):
            config["command_address"] = env_cmd

        return config

    def _get_pub_socket(self) -> zmq.Socket:
        """Get or create the ZMQ PUB socket for sending data."""
        with self._socket_lock:
            if self._pub_socket is not None:
                return self._pub_socket

            if self._context is None:
                self._context = zmq.Context()

            self._pub_socket = self._context.socket(zmq.PUB)
            self._pub_socket.connect(self._config["data_address"])

            # Small delay to let the connection establish
            time.sleep(0.1)

            return self._pub_socket

    def _start_sub_thread(self) -> None:
        """Start the subscriber thread for receiving control updates."""
        with self._socket_lock:
            if self._sub_thread is not None and self._sub_thread.is_alive():
                return

            if self._context is None:
                self._context = zmq.Context()

            self._sub_socket = self._context.socket(zmq.SUB)
            self._sub_socket.connect(self._config["command_address"])
            self._sub_socket.setsockopt_string(zmq.SUBSCRIBE, "control.update")

            self._running = True
            self._sub_thread = threading.Thread(target=self._sub_loop, daemon=True)
            self._sub_thread.start()

    def _sub_loop(self) -> None:
        """Subscriber loop for receiving control updates."""
        while self._running and self._sub_socket is not None:
            try:
                if self._sub_socket.poll(timeout=100):  # 100ms timeout
                    topic, message = self._sub_socket.recv_multipart()
                    payload = json.loads(message.decode("utf-8"))

                    control_id = payload.get("control_id")
                    value = payload.get("value")

                    if control_id in self._controls:
                        self._controls[control_id]._update(value)

            except zmq.ZMQError:
                break
            except Exception:
                pass

    def cleanup(self) -> None:
        """Cleanup ZMQ resources."""
        self._running = False

        with self._socket_lock:
            if self._pub_socket is not None:
                self._pub_socket.close()
                self._pub_socket = None

            if self._sub_socket is not None:
                self._sub_socket.close()
                self._sub_socket = None

            if self._context is not None:
                self._context.term()
                self._context = None

    def send(
        self,
        name: str,
        data: Any,
        metadata: Optional[dict[str, Any]] = None,
    ) -> None:
        """Send data to the Look At Me server."""
        socket = self._get_pub_socket()

        payload = {
            "source_id": name,
            "name": name,
            "type": "python_var",
            "data": data,
            "timestamp": time.time(),
        }

        if metadata:
            payload["metadata"] = metadata

        topic = b"var"
        message = json.dumps(payload).encode("utf-8")
        socket.send_multipart([topic, message])

    def register_control(self, ctrl: "Control") -> None:
        """Register a control and start sub thread if needed."""
        self._controls[ctrl._name] = ctrl
        self._start_sub_thread()


# Singleton instance
_client = _Client()


def send(
    name: str,
    data: Any,
    metadata: Optional[dict[str, Any]] = None,
) -> None:
    """
    Send data to the Look At Me server.

    Args:
        name: The source/variable name (used as identifier)
        data: The data to send (will be JSON serialized)
        metadata: Optional metadata about the source
    """
    _client.send(name, data, metadata)


class Control:
    """
    A controllable variable that can be modified from the frontend.

    The value is updated automatically when changed in the UI.
    """

    def __init__(
        self,
        name: str,
        default: Any,
        widget: str = "slider",
        **options: Any,
    ):
        """
        Create a controllable variable.

        Args:
            name: The control name (unique identifier)
            default: Default value
            widget: Widget type ("slider", "choice", "toggle", "number")
            **options: Widget-specific options (min, max, step, options, etc.)
        """
        self._name = name
        self._value = default
        self._widget = widget
        self._options = options
        self._lock = threading.Lock()

        # Register with client
        _client.register_control(self)

        # Register with backend
        self._register()

    def _register(self) -> None:
        """Register this control with the backend."""
        socket = _client._get_pub_socket()

        payload = {
            "control_id": self._name,
            "source_id": f"control_{self._name}",
            "widget": self._widget,
            "default": self._value,
            "value": self._value,
            "options": self._options,
            "timestamp": time.time(),
        }

        topic = b"control.register"
        message = json.dumps(payload).encode("utf-8")
        socket.send_multipart([topic, message])

    def _update(self, new_value: Any) -> None:
        """Update the value (called from subscriber thread)."""
        with self._lock:
            self._value = new_value

    @property
    def value(self) -> Any:
        """Get the current value."""
        with self._lock:
            return self._value

    @value.setter
    def value(self, new_value: Any) -> None:
        """Set the value (also sends update to server)."""
        with self._lock:
            self._value = new_value

        # Notify server of local change
        send(f"control_{self._name}", new_value, {"control_id": self._name})


def control(
    name: str,
    default: Any,
    widget: str = "slider",
    **options: Any,
) -> Control:
    """
    Create a controllable variable.

    Args:
        name: The control name (unique identifier)
        default: Default value
        widget: Widget type ("slider", "choice", "toggle", "number")
        **options: Widget-specific options

    Returns:
        Control instance

    Example:
        gain = control("gain", 1.0, widget="slider", min=0.0, max=10.0)
        mode = control("mode", "auto", widget="choice", options=["auto", "manual"])
    """
    return Control(name, default, widget, **options)
