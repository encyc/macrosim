from __future__ import annotations

from datetime import UTC, datetime
from pathlib import Path
from typing import Any
from uuid import uuid4

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from macrosim.domain.scenario import Scenario, Shock
from macrosim.domain.enums import Confidence, RelationClass, Sign
from macrosim.domain.graph import Edge, MacroGraph, Node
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
    layout: dict[str, Any] = Field(default_factory=dict)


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


def _position_payload(position: Any) -> dict[str, float] | None:
    if not isinstance(position, dict):
        return None
    try:
        return {
            "x": float(position["x"]),
            "y": float(position["y"]),
        }
    except (KeyError, TypeError, ValueError):
        return None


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


def _draft_node_class(node_type: str) -> str:
    if node_type == "condition":
        return "target"
    if node_type == "transform":
        return "identity"
    return "indicator"


def _draft_node_category(node_type: str) -> str:
    if node_type == "condition":
        return "relation_marker"
    if node_type == "transform":
        return "macro"
    return "draft_variable"


def _relation_class_for_draft(edge: dict[str, Any]) -> RelationClass:
    relation = str(edge.get("relation") or "").lower()
    if "identity" in relation or "合成" in relation or "分母" in relation or "分子" in relation:
        return RelationClass.IDENTITY
    if "政策" in relation or "目标" in relation:
        return RelationClass.POLICY_RULE
    if "代理" in relation:
        return RelationClass.PROXY
    return RelationClass.BEHAVIORAL


def _lag_distribution_for_draft_edge(edge: dict[str, Any]) -> dict[str, float]:
    relation = str(edge.get("relation") or "")
    relation_class = _relation_class_for_draft(edge)
    if relation_class == RelationClass.IDENTITY:
        return {"0Q": 1.0}
    if relation_class == RelationClass.PROXY:
        return {"0Q": 0.5, "1Q": 0.5}
    if any(keyword in relation for keyword in ["流动性", "货币", "信用", "融资"]):
        return {"1Q": 0.7, "2Q": 0.3}
    if any(keyword in relation for keyword in ["财政", "转移支付", "基建", "投资"]):
        return {"1Q": 0.4, "2Q": 0.4, "3Q": 0.2}
    if any(keyword in relation for keyword in ["价格", "平减", "PPI", "CPI"]):
        return {"1Q": 0.5, "2Q": 0.5}
    if any(keyword in relation for keyword in ["目标", "就业", "稳增长"]):
        return {"1Q": 1.0}
    return {"1Q": 1.0}


def _macro_graph_from_draft(draft: dict[str, Any]) -> MacroGraph:
    nodes = {
        str(node["id"]): Node(
            node_id=str(node["id"]),
            name_zh=str(node.get("label") or node["id"]),
            category=_draft_node_category(str(node.get("type") or "variable")),
            node_class=_draft_node_class(str(node.get("type") or "variable")),
            observable=str(node.get("type") or "variable") == "variable",
            description=str(node.get("role") or "") or None,
            confidence=Confidence.MEDIUM,
        )
        for node in draft["nodes"]
    }
    edges = [
        Edge(
            edge_id=str(edge.get("id") or f"draft_edge_{index}"),
            source=str(edge["source"]),
            target=str(edge["target"]),
            relation_class=_relation_class_for_draft(edge),
            relation_type=str(edge.get("relation") or "manual"),
            sign=Sign.POSITIVE,
            channel=str(edge.get("relation") or "manual"),
            strength=1.0,
            lag_distribution=_lag_distribution_for_draft_edge(edge),
            confidence=Confidence.MEDIUM,
            extraction_basis="rete_graph_draft",
            formula="target += source_delta",
        )
        for index, edge in enumerate(draft["edges"])
        if edge.get("source") in nodes and edge.get("target") in nodes
    ]
    return MacroGraph(
        nodes=nodes,
        edges=edges,
        version=f"project:{draft['project_id']}:draft:{draft['id']}:v{draft['version']}",
    )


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

    @app.get("/projects/{project_id}/drafts/{draft_id}")
    def get_graph_draft(project_id: str, draft_id: str) -> dict[str, Any]:
        duckdb_store = store()
        draft = duckdb_store.get_graph_draft(project_id, draft_id)
        if draft is None:
            raise HTTPException(status_code=404, detail=f"No draft found for {draft_id}")
        return draft

    @app.get("/projects/{project_id}/drafts/{draft_id}/detail")
    def graph_draft_detail(project_id: str, draft_id: str) -> dict[str, Any]:
        duckdb_store = store()
        draft = duckdb_store.get_graph_draft(project_id, draft_id)
        if draft is None:
            raise HTTPException(status_code=404, detail=f"No draft found for {draft_id}")
        graph = _macro_graph_from_draft(draft)
        layout_nodes = draft.get("layout", {}).get("nodes", {})
        nodes = []
        for node in graph.nodes.values():
            payload = _node_payload(node)
            position = _position_payload(layout_nodes.get(node.node_id))
            if position is not None:
                payload["layout_position"] = position
            nodes.append(payload)
        return {
            "version": graph.version,
            "nodes": nodes,
            "edges": [_edge_payload(edge) for edge in graph.edges],
        }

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

    @app.post("/projects/{project_id}/drafts/{draft_id}/simulate")
    def simulate_graph_draft(
        project_id: str,
        draft_id: str,
        request: SimulationRequest,
    ) -> dict[str, Any]:
        duckdb_store = store()
        draft = duckdb_store.get_graph_draft(project_id, draft_id)
        if draft is None:
            raise HTTPException(status_code=404, detail=f"No draft found for {draft_id}")
        graph = _macro_graph_from_draft(draft)
        scenario = Scenario(
            scenario_id=f"draft_{draft_id}_{request.shock_node}",
            name_zh=f"Draft shock: {request.shock_node}",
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
