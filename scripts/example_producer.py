#!/usr/bin/env python
"""
Example producer script - sends sample data to Look At Me server.

Usage:
    python scripts/example_producer.py
    # or
    make example
"""

import math
import time

from sdk.look_at_me import control, send


def main():
    print("Starting example producer...")
    print("Sending data to Look At Me server on tcp://127.0.0.1:5556")
    print("Press Ctrl+C to stop\n")

    # Create some controllable variables
    frequency = control("frequency", default=1.0, widget="slider", min=0.1, max=5.0, step=0.1)
    amplitude = control("amplitude", default=1.0, widget="slider", min=0.1, max=2.0, step=0.1)

    t = 0
    while True:
        try:
            # Generate sine and cosine waves
            sin_value = amplitude.value * math.sin(2 * math.pi * frequency.value * t)
            cos_value = amplitude.value * math.cos(2 * math.pi * frequency.value * t)

            # Send as separate variables
            send("sin", sin_value)
            send("cos", cos_value)

            # Send as combined XY data (like touchpad)
            send("xy_position", f"{sin_value:.3f} {cos_value:.3f}")

            # Send structured data
            send("wave_data", {
                "t": t,
                "sin": sin_value,
                "cos": cos_value,
                "frequency": frequency.value,
                "amplitude": amplitude.value,
            })

            print(f"\rt={t:.2f} sin={sin_value:.3f} cos={cos_value:.3f} freq={frequency.value} amp={amplitude.value}", end="")

            time.sleep(0.05)  # 20 Hz
            t += 0.05

        except KeyboardInterrupt:
            print("\n\nStopped.")
            break


if __name__ == "__main__":
    main()
