#!/usr/bin/env python
"""
Touchpad simulator - simulates touchpad output for testing.

This simulates the original use case: a touchpad sending raw coordinates
to stdout that need to be parsed and visualized.

Usage:
    # Direct with SDK
    python scripts/touchpad_simulator.py

    # With CLI wrapper (captures stdout)
    lookatme python scripts/touchpad_simulator.py --name touchpad
"""

import math
import random
import sys
import time


def simulate_touch_circle():
    """Simulate a circular touch motion."""
    t = 0
    while True:
        # Simulate circular motion with some noise
        radius = 500 + random.uniform(-10, 10)
        x = int(radius * math.cos(t) + 512)
        y = int(radius * math.sin(t) + 512)

        # Output in raw format (like a real touchpad would)
        print(f"{x} {y}")
        sys.stdout.flush()

        time.sleep(0.02)  # 50 Hz
        t += 0.05


def simulate_random_touches():
    """Simulate random touch points."""
    while True:
        x = random.randint(0, 1024)
        y = random.randint(0, 1024)

        print(f"{x} {y}")
        sys.stdout.flush()

        time.sleep(0.1)  # 10 Hz


def main():
    import argparse

    parser = argparse.ArgumentParser(description="Touchpad simulator")
    parser.add_argument(
        "--mode",
        choices=["circle", "random"],
        default="circle",
        help="Simulation mode",
    )
    args = parser.parse_args()

    print(f"Starting touchpad simulator (mode={args.mode})...", file=sys.stderr)
    print("Press Ctrl+C to stop", file=sys.stderr)

    try:
        if args.mode == "circle":
            simulate_touch_circle()
        else:
            simulate_random_touches()
    except KeyboardInterrupt:
        print("\nStopped.", file=sys.stderr)


if __name__ == "__main__":
    main()
