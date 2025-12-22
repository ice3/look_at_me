"""
FastAPI application for Look At Me - REST API and SSE streaming.

This module is designed to be framework-agnostic in its core logic,
making it easier to migrate to Django if needed.
"""

import asyncio
import json
import logging
import time
from typing import Any, Optional

from fastapi import FastAPI, HTTPException, Query, Request

from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sse_starlette.sse import EventSourceResponse

from backend.core.data_store import DataPoint, DataStore
from backend.core.source_registry import SourceRegistry
from backend.core.derived_source import DerivedSource, DerivedSourceRegistry

# Forward reference for type hint
from typing import TYPE_CHECKING
if TYPE_CHECKING:
    from backend.adapters.zmq_subscriber import ZMQSubscriber
from backend.core.dashboard import (
    Dashboard,
    DashboardPersistence,
    WidgetConfig,
    WidgetPosition,
    WidgetType,
)
from backend.core.transformations import (
    TransformPipeline,
    get_registry,
)
from backend.core.dashboard.models import (
    TransformPipeline as DashTransformPipeline,
    TransformStep,
)

logger = logging.getLogger(__name__)


# Pydantic models for API
class SourceResponse(BaseModel):
    id: str
    name: str
    type: str
    zmq_topic: str
    metadata: dict[str, Any]
    created_at: float
    last_seen: float


class DataPointResponse(BaseModel):
    timestamp: float
    source_id: str
    raw_data: Any
    transformed_data: Optional[Any] = None


class HealthResponse(BaseModel):
    status: str
    sources_count: int
    data_points: dict[str, int]


# Dashboard Pydantic models
class CreateDashboardRequest(BaseModel):
    name: str
    description: str = ""


class UpdateDashboardRequest(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None


class WidgetPositionModel(BaseModel):
    x: int
    y: int
    w: int
    h: int


# Transformation Pydantic models (defined before widget requests that use them)
class TransformStepModel(BaseModel):
    name: str
    params: dict[str, Any] = {}


class TransformPipelineModel(BaseModel):
    steps: list[TransformStepModel]


class CreateWidgetRequest(BaseModel):
    type: str
    name: str
    source_id: str
    position: WidgetPositionModel
    transform_pipeline: Optional[TransformPipelineModel] = None
    options: dict[str, Any] = {}


class UpdateWidgetRequest(BaseModel):
    name: Optional[str] = None
    source_id: Optional[str] = None
    position: Optional[WidgetPositionModel] = None
    transform_pipeline: Optional[TransformPipelineModel] = None
    options: Optional[dict[str, Any]] = None


class UpdateLayoutRequest(BaseModel):
    layouts: list[dict[str, Any]]  # [{id, x, y, w, h}, ...]


class TransformPreviewRequest(BaseModel):
    sample_data: Any
    pipeline: TransformPipelineModel


class TransformStepResultModel(BaseModel):
    step_name: str
    input_data: Any
    output_data: Any
    success: bool
    error: Optional[str] = None


class TransformPreviewResponse(BaseModel):
    result: Any
    error: Optional[str] = None
    steps_results: list[TransformStepResultModel]


# Derived Source Pydantic models
class CreateDerivedSourceRequest(BaseModel):
    name: str
    parent_source_id: str
    transform_pipeline: TransformPipelineModel


class UpdateDerivedSourceRequest(BaseModel):
    name: Optional[str] = None
    transform_pipeline: Optional[TransformPipelineModel] = None


class DerivedSourceResponse(BaseModel):
    id: str
    name: str
    parent_source_id: str
    transform_pipeline: dict[str, Any]
    created_at: float
    last_error: Optional[str] = None


class UpdateControlRequest(BaseModel):
    value: Any


def create_app(
    data_store: DataStore,
    source_registry: SourceRegistry,
    dashboard_persistence: DashboardPersistence,
    derived_registry: Optional[DerivedSourceRegistry] = None,
    zmq_subscriber: Optional["ZMQSubscriber"] = None,
) -> FastAPI:
    """
    Create and configure the FastAPI application.

    Args:
        data_store: DataStore instance
        source_registry: SourceRegistry instance
        dashboard_persistence: DashboardPersistence instance
        derived_registry: DerivedSourceRegistry instance for derived sources

    Returns:
        Configured FastAPI application
    """
    app = FastAPI(
        title="Look At Me",
        description="Real-time debugging visualization API",
        version="0.1.0",
    )

    # CORS middleware for frontend
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],  # TODO: Configure properly for production
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Store references for route handlers
    app.state.data_store = data_store
    app.state.source_registry = source_registry
    app.state.derived_registry = derived_registry

    # Track SSE error events for derived sources
    error_queues: list[asyncio.Queue] = []

    def on_derived_error(derived_source_id: str, error_msg: str):
        """Callback for derived source errors - pushes to SSE queues."""
        for queue in error_queues:
            try:
                queue.put_nowait(("error", derived_source_id, error_msg))
            except asyncio.QueueFull:
                pass

    if derived_registry is not None:
        data_store.set_derived_registry(derived_registry)
        data_store.on_derived_error(on_derived_error)

    # Health check
    @app.get("/api/health", response_model=HealthResponse)
    async def health_check() -> HealthResponse:
        """Health check endpoint."""
        # Count only data sources (not controls)
        data_sources = [
            s for s in source_registry.get_all() if s.type.value != "control"
        ]
        return HealthResponse(
            status="ok",
            sources_count=len(data_sources),
            data_points={},
        )

    # Sources endpoints (data sources only, not controls)
    @app.get("/api/sources", response_model=list[SourceResponse])
    async def list_sources() -> list[SourceResponse]:
        """List all registered data sources (excludes controls)."""
        sources = [s for s in source_registry.get_all() if s.type.value != "control"]
        return [SourceResponse(**source.to_dict()) for source in sources]

    @app.get("/api/sources/{source_id}", response_model=SourceResponse)
    async def get_source(source_id: str) -> SourceResponse:
        """Get a specific source by ID."""
        source = source_registry.get(source_id)
        if source is None:
            raise HTTPException(status_code=404, detail="Source not found")
        return SourceResponse(**source.to_dict())

    @app.get("/api/sources/{source_id}/data", response_model=list[DataPointResponse])
    async def get_source_data(
        source_id: str,
        limit: int = Query(default=100, ge=1, le=10000),
    ) -> list[DataPointResponse]:
        """Get the latest data points for a source."""
        source = source_registry.get(source_id)
        if source is None:
            raise HTTPException(status_code=404, detail="Source not found")

        points = data_store.get_latest(source_id, n=limit)
        return [
            DataPointResponse(
                timestamp=p.timestamp,
                source_id=p.source_id,
                raw_data=p.raw_data,
                transformed_data=p.transformed_data,
            )
            for p in points
        ]

    # SSE streaming endpoint
    @app.get("/api/stream")
    async def stream_data(
        request: Request,
        sources: str = Query(..., description="Comma-separated source IDs"),
    ) -> EventSourceResponse:
        """
        Stream real-time data updates via Server-Sent Events.

        Multiple sources can be subscribed to in a single connection.
        """
        source_ids = [s.strip() for s in sources.split(",") if s.strip()]

        if not source_ids:
            raise HTTPException(status_code=400, detail="No sources specified")

        async def event_generator():
            queue: asyncio.Queue[DataPoint] = asyncio.Queue(maxsize=1000)
            subscription_ids: list[str] = []

            try:
                # Subscribe to all requested sources
                for source_id in source_ids:
                    sub_id = data_store.subscribe(source_id, queue=queue)
                    subscription_ids.append(sub_id)

                # Send initial ping
                yield {
                    "event": "ping",
                    "data": "",
                }

                # Stream data
                ping_interval = 30  # seconds
                last_ping = asyncio.get_event_loop().time()

                while True:
                    # Check if client disconnected
                    if await request.is_disconnected():
                        break

                    try:
                        # Wait for data with timeout
                        point = await asyncio.wait_for(
                            queue.get(),
                            timeout=1.0,
                        )

                        # Send immediately
                        yield {
                            "event": "data",
                            "data": json.dumps(point.to_dict()),
                        }

                    except asyncio.TimeoutError:
                        # Check if we need to send a ping
                        now = asyncio.get_event_loop().time()
                        if now - last_ping >= ping_interval:
                            yield {
                                "event": "ping",
                                "data": "",
                            }
                            last_ping = now

            finally:
                # Cleanup subscriptions
                for sub_id in subscription_ids:
                    data_store.unsubscribe(sub_id)

        return EventSourceResponse(event_generator())

    # Controls endpoints (for Control Me feature)
    @app.get("/api/controls")
    async def list_controls() -> list[dict]:
        """List all registered controls."""
        controls = []
        for source in source_registry.get_all():
            if source.type.value == "control":
                controls.append(
                    {
                        "id": source.metadata.get("control_id"),
                        "source_id": source.id,
                        "widget": source.metadata.get("widget"),
                        "default": source.metadata.get("default"),
                        "value": source.metadata.get("value"),
                        "options": source.metadata.get("options", {}),
                    }
                )
        return controls

    @app.get("/api/controls/{control_id}")
    async def get_control(control_id: str) -> dict:
        """Get a specific control by ID."""
        for source in source_registry.get_all():
            if (
                source.type.value == "control"
                and source.metadata.get("control_id") == control_id
            ):
                return {
                    "id": source.metadata.get("control_id"),
                    "source_id": source.id,
                    "widget": source.metadata.get("widget"),
                    "default": source.metadata.get("default"),
                    "value": source.metadata.get("value"),
                    "options": source.metadata.get("options", {}),
                }
        raise HTTPException(status_code=404, detail="Control not found")

    @app.put("/api/controls/{control_id}")
    async def update_control(control_id: str, req: UpdateControlRequest) -> dict:
        """Update a control's value and notify SDK clients."""
        for source in source_registry.get_all():
            if (
                source.type.value == "control"
                and source.metadata.get("control_id") == control_id
            ):
                # Update the stored value
                source.metadata["value"] = req.value

                # Notify SDK clients via ZMQ
                if zmq_subscriber is not None:
                    await zmq_subscriber.send_control_update(control_id, req.value)

                return {
                    "id": source.metadata.get("control_id"),
                    "source_id": source.id,
                    "widget": source.metadata.get("widget"),
                    "default": source.metadata.get("default"),
                    "value": source.metadata.get("value"),
                    "options": source.metadata.get("options", {}),
                }
        raise HTTPException(status_code=404, detail="Control not found")

    # Transformation endpoints
    @app.get("/api/transformations")
    async def list_transformations() -> list[dict]:
        """List all available transformations with their schemas."""
        registry = get_registry()
        return registry.list_all()

    @app.post("/api/transformations/preview", response_model=TransformPreviewResponse)
    async def preview_transformation(
        req: TransformPreviewRequest,
    ) -> TransformPreviewResponse:
        """Preview a transformation pipeline on sample data.

        Returns the final result and intermediate step results for debugging.
        """
        pipeline_data = {"steps": [s.model_dump() for s in req.pipeline.steps]}
        pipeline = TransformPipeline.from_dict(pipeline_data)

        # Validate pipeline first
        errors = pipeline.validate()
        if errors:
            return TransformPreviewResponse(
                result=None,
                error="; ".join(errors),
                steps_results=[],
            )

        # Execute with trace
        result, step_results = pipeline.execute_with_trace(req.sample_data)

        return TransformPreviewResponse(
            result=result,
            error=None
            if all(r.success for r in step_results)
            else step_results[-1].error
            if step_results
            else None,
            steps_results=[
                TransformStepResultModel(
                    step_name=r.step_name,
                    input_data=r.input_data,
                    output_data=r.output_data,
                    success=r.success,
                    error=r.error,
                )
                for r in step_results
            ],
        )

    # Derived Sources endpoints
    @app.get("/api/derived-sources", response_model=list[DerivedSourceResponse])
    async def list_derived_sources() -> list[DerivedSourceResponse]:
        """List all derived sources."""
        if derived_registry is None:
            return []
        sources = derived_registry.get_all()
        return [
            DerivedSourceResponse(
                id=s.id,
                name=s.name,
                parent_source_id=s.parent_source_id,
                transform_pipeline=s.transform_pipeline.to_dict(),
                created_at=s.created_at,
                last_error=s.last_error,
            )
            for s in sources
        ]

    @app.post("/api/derived-sources", response_model=DerivedSourceResponse)
    async def create_derived_source(req: CreateDerivedSourceRequest) -> DerivedSourceResponse:
        """Create a new derived source."""
        if derived_registry is None:
            raise HTTPException(status_code=500, detail="Derived sources not configured")

        # Validate: parent must not be a derived source
        if req.parent_source_id.startswith("derived_"):
            raise HTTPException(
                status_code=400,
                detail="parent_source_id must reference an original source, not a derived source",
            )

        # Check parent source exists
        parent = source_registry.get(req.parent_source_id)
        if parent is None:
            raise HTTPException(status_code=404, detail="Parent source not found")

        try:
            steps = [{"name": s.name, "params": s.params} for s in req.transform_pipeline.steps]
            derived = DerivedSource.create(
                name=req.name,
                parent_source_id=req.parent_source_id,
                steps=steps,
            )
            derived_registry.register(derived)

            return DerivedSourceResponse(
                id=derived.id,
                name=derived.name,
                parent_source_id=derived.parent_source_id,
                transform_pipeline=derived.transform_pipeline.to_dict(),
                created_at=derived.created_at,
                last_error=derived.last_error,
            )
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))

    @app.get("/api/derived-sources/{source_id}", response_model=DerivedSourceResponse)
    async def get_derived_source(source_id: str) -> DerivedSourceResponse:
        """Get a derived source by ID."""
        if derived_registry is None:
            raise HTTPException(status_code=500, detail="Derived sources not configured")

        derived = derived_registry.get(source_id)
        if derived is None:
            raise HTTPException(status_code=404, detail="Derived source not found")

        return DerivedSourceResponse(
            id=derived.id,
            name=derived.name,
            parent_source_id=derived.parent_source_id,
            transform_pipeline=derived.transform_pipeline.to_dict(),
            created_at=derived.created_at,
            last_error=derived.last_error,
        )

    @app.put("/api/derived-sources/{source_id}", response_model=DerivedSourceResponse)
    async def update_derived_source(
        source_id: str, req: UpdateDerivedSourceRequest
    ) -> DerivedSourceResponse:
        """Update a derived source."""
        if derived_registry is None:
            raise HTTPException(status_code=500, detail="Derived sources not configured")

        updates: dict[str, Any] = {}
        if req.name is not None:
            updates["name"] = req.name
        if req.transform_pipeline is not None:
            updates["transform_pipeline"] = {
                "steps": [s.model_dump() for s in req.transform_pipeline.steps]
            }

        derived = derived_registry.update(source_id, updates)
        if derived is None:
            raise HTTPException(status_code=404, detail="Derived source not found")

        return DerivedSourceResponse(
            id=derived.id,
            name=derived.name,
            parent_source_id=derived.parent_source_id,
            transform_pipeline=derived.transform_pipeline.to_dict(),
            created_at=derived.created_at,
            last_error=derived.last_error,
        )

    @app.delete("/api/derived-sources/{source_id}")
    async def delete_derived_source(source_id: str) -> dict:
        """Delete a derived source."""
        if derived_registry is None:
            raise HTTPException(status_code=500, detail="Derived sources not configured")

        if not derived_registry.unregister(source_id):
            raise HTTPException(status_code=404, detail="Derived source not found")

        return {"status": "deleted"}

    # Dashboard endpoints
    @app.get("/api/dashboards")
    async def list_dashboards() -> list[dict]:
        """List all dashboards (summaries)."""
        summaries = dashboard_persistence.list_dashboards()
        return [s.to_dict() for s in summaries]

    @app.post("/api/dashboards")
    async def create_dashboard(req: CreateDashboardRequest) -> dict:
        """Create a new dashboard."""
        dashboard = Dashboard.create(name=req.name, description=req.description)
        dashboard_persistence.save_dashboard(dashboard)
        return dashboard.to_dict()

    @app.get("/api/dashboards/{dashboard_id}")
    async def get_dashboard(dashboard_id: str) -> dict:
        """Get a dashboard by ID."""
        dashboard = dashboard_persistence.load_dashboard(dashboard_id)
        if dashboard is None:
            raise HTTPException(status_code=404, detail="Dashboard not found")
        return dashboard.to_dict()

    @app.put("/api/dashboards/{dashboard_id}")
    async def update_dashboard(dashboard_id: str, req: UpdateDashboardRequest) -> dict:
        """Update a dashboard's metadata."""
        dashboard = dashboard_persistence.load_dashboard(dashboard_id)
        if dashboard is None:
            raise HTTPException(status_code=404, detail="Dashboard not found")

        if req.name is not None:
            dashboard.name = req.name
        if req.description is not None:
            dashboard.description = req.description

        import time

        dashboard.updated_at = time.time()
        dashboard_persistence.save_dashboard(dashboard)
        return dashboard.to_dict()

    @app.delete("/api/dashboards/{dashboard_id}")
    async def delete_dashboard(dashboard_id: str) -> dict:
        """Delete a dashboard."""
        if not dashboard_persistence.delete_dashboard(dashboard_id):
            raise HTTPException(status_code=404, detail="Dashboard not found")
        return {"status": "deleted"}

    # Widget endpoints
    @app.post("/api/dashboards/{dashboard_id}/widgets")
    async def add_widget(dashboard_id: str, req: CreateWidgetRequest) -> dict:
        """Add a widget to a dashboard."""
        dashboard = dashboard_persistence.load_dashboard(dashboard_id)
        if dashboard is None:
            raise HTTPException(status_code=404, detail="Dashboard not found")

        try:
            widget_type = WidgetType(req.type)
        except ValueError:
            raise HTTPException(
                status_code=400, detail=f"Invalid widget type: {req.type}"
            )

        # Create transform pipeline if provided
        transform_pipeline = None
        if req.transform_pipeline:
            steps = [
                TransformStep(s.name, s.params) for s in req.transform_pipeline.steps
            ]
            transform_pipeline = DashTransformPipeline(steps=steps)

        widget = WidgetConfig.create(
            type=widget_type,
            name=req.name,
            source_id=req.source_id,
            position=WidgetPosition(
                x=req.position.x,
                y=req.position.y,
                w=req.position.w,
                h=req.position.h,
            ),
            transform_pipeline=transform_pipeline,
            options=req.options,
        )
        dashboard.add_widget(widget)
        dashboard_persistence.save_dashboard(dashboard)
        return widget.to_dict()

    @app.put("/api/dashboards/{dashboard_id}/widgets/{widget_id}")
    async def update_widget(
        dashboard_id: str, widget_id: str, req: UpdateWidgetRequest
    ) -> dict:
        """Update a widget."""
        dashboard = dashboard_persistence.load_dashboard(dashboard_id)
        if dashboard is None:
            raise HTTPException(status_code=404, detail="Dashboard not found")

        updates: dict[str, Any] = {}
        if req.name is not None:
            updates["name"] = req.name
        if req.source_id is not None:
            updates["source_id"] = req.source_id
        if req.position is not None:
            updates["position"] = {
                "x": req.position.x,
                "y": req.position.y,
                "w": req.position.w,
                "h": req.position.h,
            }
        if req.transform_pipeline is not None:
            updates["transform_pipeline"] = {
                "steps": [s.model_dump() for s in req.transform_pipeline.steps]
            }
        if req.options is not None:
            updates["options"] = req.options

        if not dashboard.update_widget(widget_id, updates):
            raise HTTPException(status_code=404, detail="Widget not found")

        dashboard_persistence.save_dashboard(dashboard)
        widget = dashboard.get_widget(widget_id)
        return widget.to_dict() if widget else {}

    @app.delete("/api/dashboards/{dashboard_id}/widgets/{widget_id}")
    async def delete_widget(dashboard_id: str, widget_id: str) -> dict:
        """Delete a widget from a dashboard."""
        dashboard = dashboard_persistence.load_dashboard(dashboard_id)
        if dashboard is None:
            raise HTTPException(status_code=404, detail="Dashboard not found")

        if not dashboard.remove_widget(widget_id):
            raise HTTPException(status_code=404, detail="Widget not found")

        dashboard_persistence.save_dashboard(dashboard)
        return {"status": "deleted"}

    @app.put("/api/dashboards/{dashboard_id}/layout")
    async def update_layout(dashboard_id: str, req: UpdateLayoutRequest) -> dict:
        """Update widget positions in bulk (after drag/resize)."""
        dashboard = dashboard_persistence.load_dashboard(dashboard_id)
        if dashboard is None:
            raise HTTPException(status_code=404, detail="Dashboard not found")

        for layout in req.layouts:
            widget_id = layout.get("id") or layout.get("i")
            if widget_id:
                dashboard.update_widget(
                    widget_id,
                    {
                        "position": {
                            "x": layout.get("x", 0),
                            "y": layout.get("y", 0),
                            "w": layout.get("w", 2),
                            "h": layout.get("h", 2),
                        }
                    },
                )

        dashboard_persistence.save_dashboard(dashboard)
        return dashboard.to_dict()

    return app
