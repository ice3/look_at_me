"""
Look At Me SDK - Send data to the Look At Me server for visualization.

Usage:
    from look_at_me import send, control

    send("temperature", 25.5)
    gain = control("gain", default=1.0, widget="slider", min=0.0, max=10.0)
"""

from sdk.look_at_me import Control, control, send

__all__ = ["send", "control", "Control"]
