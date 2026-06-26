from __future__ import annotations

from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from macrosim.domain.scenario import Scenario, Shock
from macrosim.engine.propagation import PropagationEngine
from macrosim.storage.duckdb_store import DuckDBStore


class SimulationRequest(BaseModel):
    shock_node: str
    shock_value: float
    horizon: int = 8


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
        allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/graphs/{version}")
    def graph_summary(version: str) -> dict[str, int | str]:
        graph = DuckDBStore(db_path).load_graph(version)
        return {
            "version": graph.version,
            "node_count": len(graph.nodes),
            "edge_count": len(graph.edges),
        }

    @app.get("/graphs/{version}/detail")
    def graph_detail(version: str) -> dict:
        graph = DuckDBStore(db_path).load_graph(version)
        return {
            "version": graph.version,
            "nodes": [_node_payload(node) for node in graph.nodes.values()],
            "edges": [_edge_payload(edge) for edge in graph.edges],
        }

    @app.post("/graphs/{version}/simulate")
    def simulate(version: str, request: SimulationRequest) -> dict:
        graph = DuckDBStore(db_path).load_graph(version)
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
