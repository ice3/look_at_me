"""
Dashboard persistence layer - JSON file storage.
"""

import json
import logging
from pathlib import Path

from .models import Dashboard, DashboardSummary

logger = logging.getLogger(__name__)


class DashboardPersistence:
    """Handles loading and saving dashboards to JSON files."""

    def __init__(self, dashboards_dir: Path):
        self.dashboards_dir = dashboards_dir
        self.dashboards_dir.mkdir(parents=True, exist_ok=True)

    def _get_path(self, dashboard_id: str) -> Path:
        """Get the file path for a dashboard."""
        return self.dashboards_dir / f"{dashboard_id}.json"

    def list_dashboards(self) -> list[DashboardSummary]:
        """List all dashboards (summaries only)."""
        summaries = []
        for path in self.dashboards_dir.glob("*.json"):
            try:
                dashboard = self.load_dashboard(path.stem)
                if dashboard:
                    summaries.append(DashboardSummary.from_dashboard(dashboard))
            except Exception as e:
                logger.warning(f"Failed to load dashboard {path}: {e}")
        return sorted(summaries, key=lambda s: s.updated_at, reverse=True)

    def load_dashboard(self, dashboard_id: str) -> Dashboard | None:
        """Load a dashboard by ID."""
        path = self._get_path(dashboard_id)
        if not path.exists():
            return None

        try:
            with open(path, "r", encoding="utf-8") as f:
                data = json.load(f)
            return Dashboard.from_dict(data)
        except (json.JSONDecodeError, KeyError) as e:
            logger.error(f"Failed to load dashboard {dashboard_id}: {e}")
            return None

    def save_dashboard(self, dashboard: Dashboard) -> None:
        """Save a dashboard to disk."""
        path = self._get_path(dashboard.id)
        with open(path, "w", encoding="utf-8") as f:
            json.dump(dashboard.to_dict(), f, indent=2)
        logger.info(f"Saved dashboard {dashboard.id} to {path}")

    def delete_dashboard(self, dashboard_id: str) -> bool:
        """Delete a dashboard. Returns True if found and deleted."""
        path = self._get_path(dashboard_id)
        if path.exists():
            path.unlink()
            logger.info(f"Deleted dashboard {dashboard_id}")
            return True
        return False

    def export_dashboard(self, dashboard_id: str) -> str | None:
        """Export a dashboard as JSON string."""
        dashboard = self.load_dashboard(dashboard_id)
        if dashboard is None:
            return None
        return json.dumps(dashboard.to_dict(), indent=2)

    def import_dashboard(self, json_str: str) -> Dashboard:
        """Import a dashboard from JSON string."""
        data = json.loads(json_str)
        dashboard = Dashboard.from_dict(data)
        self.save_dashboard(dashboard)
        return dashboard

    def dashboard_exists(self, dashboard_id: str) -> bool:
        """Check if a dashboard exists."""
        return self._get_path(dashboard_id).exists()
