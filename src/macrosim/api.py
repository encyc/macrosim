from __future__ import annotations

from datetime import UTC, datetime
from pathlib import Path
from typing import Any
from uuid import uuid4

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from macrosim.domain.scenario import Scenario, Shock
from macrosim.engine.propagation import PropagationEngine
from macrosim.storage.duckdb_store import DuckDBStore


class SimulationRequest(BaseModel):
    shock_node: str
    shock_value: float
    horizon: int = 8


class ProjectCreateRequest(BaseModel):
    name: str
    description: str | None = None
    base_graph_version: str = "reference_v1"


class GraphDraftSaveRequest(BaseModel):
    name: str = "Untitled draft"
    status: str = "draft"
    source: str = "rete_builder"
    nodes: list[dict[str, Any]]
    edges: list[dict[str, Any]]
    layout: dict[str, Any] = {}


def _now_iso() -> str:
    return datetime.now(UTC).isoformat()


def _enum_value(value: object) -> str:
    return getattr(value, "value", str(value))


def _node_payload(node) -> dict:
    return {
        "id": node.node_id,
        "name_zh": node.name_zh,
        "category": node.category,
        "sub_category": node.sub_category,
        "node_class": node.node_class,
        "frequency": node.frequency,
        "unit": node.unit,
        "observable": node.observable,
        "weight_or_share": node.weight_or_share,
        "source_hint": node.source_hint,
        "description": node.description,
        "notes": node.notes,
        "confidence": _enum_value(node.confidence),
    }


def _edge_payload(edge) -> dict:
    return {
        "id": edge.edge_id,
        "source": edge.source,
        "target": edge.target,
        "relation_class": _enum_value(edge.relation_class),
        "relation_type": edge.relation_type,
        "direction": edge.direction,
        "frequency": edge.frequency,
        "extraction_basis": edge.extraction_basis,
        "sign": _enum_value(edge.sign),
        "channel": edge.channel,
        "weight_raw": edge.weight_raw,
        "strength": edge.strength,
        "lag_distribution": edge.lag_distribution,
        "confidence": _enum_value(edge.confidence),
        "validation_status": edge.validation_status,
        "formula": edge.formula,
        "note": edge.note,
    }


def create_app(db_path: str | Path = "data/warehouse/macrosim.duckdb") -> FastAPI:
    app = FastAPI(title="MacroSim Workbench API")
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[
            "http://localhost:5173",
            "http://127.0.0.1:5173",
            "http://localhost:5174",
            "http://127.0.0.1:5174",
        ],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    def store() -> DuckDBStore:
        duckdb_store = DuckDBStore(db_path)
        duckdb_store.initialize()
        return duckdb_store

    @app.get("/projects")
    def list_projects() -> dict[str, list[dict[str, Any]]]:
        return {"projects": store().list_projects()}

    @app.post("/projects")
    def create_project(request: ProjectCreateRequest) -> dict[str, Any]:
        created_at = _now_iso()
        project = {
            "id": f"project_{uuid4().hex}",
            "name": request.name,
            "description": request.description,
            "base_graph_version": request.base_graph_version,
            "current_draft_id": None,
            "status": "draft",
            "created_at": created_at,
            "updated_at": created_at,
        }
        return store().create_project(project)

    @app.get("/projects/{project_id}")
    def get_project(project_id: str) -> dict[str, Any]:
        project = store().get_project(project_id)
        if project is None:
            raise HTTPException(status_code=404, detail=f"No project found for {project_id}")
        return project

    @app.get("/projects/{project_id}/drafts")
    def list_graph_drafts(project_id: str) -> dict[str, list[dict[str, Any]]]:
        duckdb_store = store()
        if duckdb_store.get_project(project_id) is None:
            raise HTTPException(status_code=404, detail=f"No project found for {project_id}")
        return {"drafts": duckdb_store.list_graph_drafts(project_id)}

    @app.post("/projects/{project_id}/drafts")
    def save_graph_draft(project_id: str, request: GraphDraftSaveRequest) -> dict[str, Any]:
        duckdb_store = store()
        if duckdb_store.get_project(project_id) is None:
            raise HTTPException(status_code=404, detail=f"No project found for {project_id}")
        created_at = _now_iso()
        draft = {
            "id": f"draft_{uuid4().hex}",
            "project_id": project_id,
            "name": request.name,
            "status": request.status,
            "source": request.source,
            "nodes": request.nodes,
            "edges": request.edges,
            "layout": request.layout,
            "created_at": created_at,
            "updated_at": created_at,
        }
        return duckdb_store.save_graph_draft(
            project_id=project_id,
            draft=draft,
            project_updated_at=created_at,
        )

    @app.get("/graphs/{version}")
    def graph_summary(version: str) -> dict[str, int | str]:
        graph = store().load_graph(version)
        return {
            "version": graph.version,
            "node_count": len(graph.nodes),
            "edge_count": len(graph.edges),
        }

    @app.get("/graphs/{version}/detail")
    def graph_detail(version: str) -> dict:
        graph = store().load_graph(version)
        return {
            "version": graph.version,
            "nodes": [_node_payload(node) for node in graph.nodes.values()],
            "edges": [_edge_payload(edge) for edge in graph.edges],
        }

    @app.post("/graphs/{version}/simulate")
    def simulate(version: str, request: SimulationRequest) -> dict:
        graph = store().load_graph(version)
        scenario = Scenario(
            scenario_id=f"api_{request.shock_node}",
            name_zh=f"API shock: {request.shock_node}",
            horizon=request.horizon,
            shocks=[
                Shock(
                    node_id=request.shock_node,
                    start_period="0Q",
                    path={"0Q": request.shock_value},
                )
            ],
        )
        result = PropagationEngine(graph).run(scenario)
        return result.model_dump()

    return app


app = create_app()
