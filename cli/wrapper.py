#!/usr/bin/env python
"""
Run a command and send its stdout to Look At Me server.

Usage:
    lookatme myvar -- cat data.txt
    lookatme myvar -- python script.py
    lookatme logs -- tail -f /var/log/syslog
"""

import argparse
import subprocess
import sys

from sdk.look_at_me import send


def main():
    parser = argparse.ArgumentParser(
        description="Run a command and send output to Look At Me server",
        usage="lookatme <variable_name> -- <command>",
    )
    parser.add_argument(
        "name",
        help="Variable name to use in Look At Me",
    )
    parser.add_argument(
        "--numeric", "-n",
        action="store_true",
        help="Parse each line as a number",
    )
    parser.add_argument(
        "--json", "-j",
        action="store_true",
        help="Parse each line as JSON",
    )
    parser.add_argument(
        "command",
        nargs=argparse.REMAINDER,
        help="Command to run (after --)",
    )

    args = parser.parse_args()

    # Remove leading "--" if present
    command = args.command
    if command and command[0] == "--":
        command = command[1:]

    if not command:
        parser.error("No command specified. Usage: lookatme myvar -- command")

    try:
        process = subprocess.Popen(
            command,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            bufsize=1,  # Line buffered
        )

        for line in process.stdout:
            line = line.rstrip('\n\r')
            if not line:
                continue

            # Also print to stdout so user sees the output
            print(line)

            value = line
            if args.numeric:
                try:
                    value = float(line)
                except ValueError:
                    pass
            elif args.json:
                import json
                try:
                    value = json.loads(line)
                except json.JSONDecodeError:
                    pass

            send(args.name, value)

        process.wait()
        sys.exit(process.returncode)

    except KeyboardInterrupt:
        process.terminate()
        sys.exit(130)
    except FileNotFoundError:
        print(f"Command not found: {command[0]}", file=sys.stderr)
        sys.exit(127)


if __name__ == "__main__":
    main()
