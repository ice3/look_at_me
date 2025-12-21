"""
Dashboard and Widget models for Look At Me.
"""

from dataclasses import dataclass, field
from enum import Enum
from typing import Any
import time
import uuid


class WidgetType(str, Enum):
    TEXT = "text"
    LINE_CHART = "line_chart"
    XY_SCATTER = "xy_scatter"
    HISTOGRAM = "histogram"
    HISTORY_TEXT = "history_text"


@dataclass
class WidgetPosition:
    """Position and size of a widget in the grid."""
    x: int
    y: int
    w: int
    h: int

    def to_dict(self) -> dict:
        return {"x": self.x, "y": self.y, "w": self.w, "h": self.h}

    @classmethod
    def from_dict(cls, data: dict) -> "WidgetPosition":
        return cls(x=data["x"], y=data["y"], w=data["w"], h=data["h"])


@dataclass
class TransformStep:
    """A single transformation step in a pipeline."""
    name: str
    params: dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> dict:
        return {"name": self.name, "params": self.params}

    @classmethod
    def from_dict(cls, data: dict) -> "TransformStep":
        return cls(name=data["name"], params=data.get("params", {}))


@dataclass
class TransformPipeline:
    """A pipeline of transformation steps."""
    steps: list[TransformStep] = field(default_factory=list)

    def to_dict(self) -> dict:
        return {"steps": [step.to_dict() for step in self.steps]}

    @classmethod
    def from_dict(cls, data: dict) -> "TransformPipeline":
        steps = [TransformStep.from_dict(s) for s in data.get("steps", [])]
        return cls(steps=steps)


@dataclass
class WidgetConfig:
    """Configuration for a single widget."""
    id: str
    type: WidgetType
    name: str
    source_id: str
    position: WidgetPosition
    transform_pipeline: TransformPipeline = field(default_factory=TransformPipeline)
    options: dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "type": self.type.value,
            "name": self.name,
            "source_id": self.source_id,
            "position": self.position.to_dict(),
            "transform_pipeline": self.transform_pipeline.to_dict(),
            "options": self.options,
        }

    @classmethod
    def from_dict(cls, data: dict) -> "WidgetConfig":
        return cls(
            id=data["id"],
            type=WidgetType(data["type"]),
            name=data["name"],
            source_id=data["source_id"],
            position=WidgetPosition.from_dict(data["position"]),
            transform_pipeline=TransformPipeline.from_dict(
                data.get("transform_pipeline", {"steps": []})
            ),
            options=data.get("options", {}),
        )

    @classmethod
    def create(
        cls,
        type: WidgetType,
        name: str,
        source_id: str,
        position: WidgetPosition,
        transform_pipeline: "TransformPipeline | None" = None,
        options: dict[str, Any] | None = None,
    ) -> "WidgetConfig":
        """Factory method to create a new widget with a generated ID."""
        return cls(
            id=f"w_{uuid.uuid4().hex[:8]}",
            type=type,
            name=name,
            source_id=source_id,
            position=position,
            transform_pipeline=transform_pipeline or TransformPipeline(),
            options=options or {},
        )


@dataclass
class Dashboard:
    """A dashboard containing multiple widgets."""
    id: str
    name: str
    description: str = ""
    widgets: list[WidgetConfig] = field(default_factory=list)
    created_at: float = field(default_factory=time.time)
    updated_at: float = field(default_factory=time.time)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "name": self.name,
            "description": self.description,
            "widgets": [w.to_dict() for w in self.widgets],
            "created_at": self.created_at,
            "updated_at": self.updated_at,
        }

    @classmethod
    def from_dict(cls, data: dict) -> "Dashboard":
        widgets = [WidgetConfig.from_dict(w) for w in data.get("widgets", [])]
        return cls(
            id=data["id"],
            name=data["name"],
            description=data.get("description", ""),
            widgets=widgets,
            created_at=data.get("created_at", time.time()),
            updated_at=data.get("updated_at", time.time()),
        )

    @classmethod
    def create(cls, name: str, description: str = "") -> "Dashboard":
        """Factory method to create a new dashboard with a generated ID."""
        return cls(
            id=f"dash_{uuid.uuid4().hex[:8]}",
            name=name,
            description=description,
        )

    def add_widget(self, widget: WidgetConfig) -> None:
        """Add a widget to the dashboard."""
        self.widgets.append(widget)
        self.updated_at = time.time()

    def remove_widget(self, widget_id: str) -> bool:
        """Remove a widget by ID. Returns True if found and removed."""
        for i, w in enumerate(self.widgets):
            if w.id == widget_id:
                self.widgets.pop(i)
                self.updated_at = time.time()
                return True
        return False

    def get_widget(self, widget_id: str) -> WidgetConfig | None:
        """Get a widget by ID."""
        for w in self.widgets:
            if w.id == widget_id:
                return w
        return None

    def update_widget(self, widget_id: str, updates: dict) -> bool:
        """Update a widget's properties. Returns True if found and updated."""
        widget = self.get_widget(widget_id)
        if widget is None:
            return False

        if "name" in updates:
            widget.name = updates["name"]
        if "source_id" in updates:
            widget.source_id = updates["source_id"]
        if "position" in updates:
            widget.position = WidgetPosition.from_dict(updates["position"])
        if "transform_pipeline" in updates:
            widget.transform_pipeline = TransformPipeline.from_dict(
                updates["transform_pipeline"]
            )
        if "options" in updates:
            widget.options = updates["options"]

        self.updated_at = time.time()
        return True


@dataclass
class DashboardSummary:
    """Lightweight summary of a dashboard for listing."""
    id: str
    name: str
    description: str
    widget_count: int
    updated_at: float

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "name": self.name,
            "description": self.description,
            "widget_count": self.widget_count,
            "updated_at": self.updated_at,
        }

    @classmethod
    def from_dashboard(cls, dashboard: Dashboard) -> "DashboardSummary":
        return cls(
            id=dashboard.id,
            name=dashboard.name,
            description=dashboard.description,
            widget_count=len(dashboard.widgets),
            updated_at=dashboard.updated_at,
        )
