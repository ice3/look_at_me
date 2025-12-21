#!/usr/bin/env python
"""
Read from stdin and send each line to Look At Me server.

Usage:
    cat data.txt | lookatme-pipe myvar
    tail -f /var/log/syslog | lookatme-pipe syslog
    some_command | lookatme-pipe output
"""

import argparse
import sys

from sdk.look_at_me import send


def main():
    parser = argparse.ArgumentParser(
        description="Pipe stdin to Look At Me server",
        usage="command | lookatme-pipe <variable_name>",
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

    args = parser.parse_args()

    try:
        for line in sys.stdin:
            line = line.rstrip('\n\r')
            if not line:
                continue

            value = line
            if args.numeric:
                try:
                    value = float(line)
                except ValueError:
                    pass  # Keep as string
            elif args.json:
                import json
                try:
                    value = json.loads(line)
                except json.JSONDecodeError:
                    pass  # Keep as string

            send(args.name, value)

    except KeyboardInterrupt:
        pass
    except BrokenPipeError:
        pass


if __name__ == "__main__":
    main()
