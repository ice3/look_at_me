.PHONY: help install install-dev venv clean server test lint format example producer touchpad frontend

# Default target
help:
	@echo "Look At Me - Development Commands"
	@echo ""
	@echo "Setup:"
	@echo "  make venv          Create virtual environment with uv"
	@echo "  make install       Install dependencies"
	@echo "  make install-dev   Install with dev dependencies"
	@echo ""
	@echo "Development:"
	@echo "  make server        Start the backend server"
	@echo "  make server-dev    Start server with auto-reload"
	@echo "  make frontend      Start frontend dev server"
	@echo "  make test          Run tests"
	@echo "  make lint          Run linter"
	@echo "  make format        Format code"
	@echo ""
	@echo "Producers (data sources):"
	@echo "  make producer      Run example producer (sin, cos, xy, wave_data)"
	@echo "  make touchpad      Run touchpad simulator (circle mode)"
	@echo "  make touchpad-random  Run touchpad simulator (random mode)"
	@echo ""
	@echo "Cleanup:"
	@echo "  make clean         Remove build artifacts and caches"

# Virtual environment
venv:
	uv venv
	@echo "Virtual environment created. Use 'make install' or 'make install-dev' to install dependencies."

# Install dependencies
install: venv
	uv pip install -e .

install-dev: venv
	uv pip install -e ".[dev]"

# Run server
server:
	uv run python -m backend.main

server-dev:
	uv run python -m backend.main --reload

# Testing
test:
	uv run pytest tests/ -v

# Linting and formatting
lint:
	uv run ruff check backend/ sdk/ cli/

format:
	uv run ruff format backend/ sdk/ cli/

# Run producers
example:
	uv run python scripts/example_producer.py

producer:
	uv run python scripts/example_producer.py

touchpad:
	uv run python scripts/touchpad_simulator.py --mode circle

touchpad-random:
	uv run python scripts/touchpad_simulator.py --mode random

# Frontend
frontend:
	cd frontend && npm run dev

# Cleanup
clean:
	rm -rf .venv
	rm -rf __pycache__ */__pycache__ */*/__pycache__
	rm -rf *.egg-info
	rm -rf .pytest_cache
	rm -rf .ruff_cache
	rm -rf dist build
