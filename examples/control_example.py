"""
Example demonstrating the Control Me feature.

Run this script while the Look At Me server is running.
Controls will appear in the sidebar of the dashboard.
"""

import time
import math
from look_at_me import send, control

# Create controls
amplitude = control("amplitude", default=1.0, widget="slider", min=0.1, max=5.0, step=0.1)
frequency = control("frequency", default=1.0, widget="slider", min=0.1, max=10.0, step=0.1)
offset = control("offset", default=0.0, widget="number", min=-10.0, max=10.0)
enabled = control("enabled", default=True, widget="toggle")
waveform = control("waveform", default="sine", widget="choice", options=["sine", "square", "triangle"])

print("Control Me example running...")
print("Controls registered:")
print(f"  - amplitude: slider (0.1-5.0), current: {amplitude.value}")
print(f"  - frequency: slider (0.1-10.0), current: {frequency.value}")
print(f"  - offset: number (-10 to 10), current: {offset.value}")
print(f"  - enabled: toggle, current: {enabled.value}")
print(f"  - waveform: choice (sine/square/triangle), current: {waveform.value}")
print("\nOpen the dashboard and adjust controls in the sidebar.")
print("Press Ctrl+C to stop.\n")

t = 0
while True:
    if enabled.value:
        # Generate waveform based on selected type
        phase = 2 * math.pi * frequency.value * t

        if waveform.value == "sine":
            value = math.sin(phase)
        elif waveform.value == "square":
            value = 1.0 if math.sin(phase) >= 0 else -1.0
        elif waveform.value == "triangle":
            value = 2 * abs((phase / math.pi) % 2 - 1) - 1
        else:
            value = math.sin(phase)

        # Apply amplitude and offset
        value = amplitude.value * value + offset.value

        send("controlled_wave", value)

    t += 0.01
    time.sleep(0.01)
