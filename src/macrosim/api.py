from __future__ import annotations

from pathlib import Path

from fastapi import FastAPI
from pydantic import BaseModel

from macrosim.domain.scenario import Scenario, Shock
from macrosim.engine.propagation import PropagationEngine
from macrosim.storage.duckdb_store import DuckDBStore


class SimulationRequest(BaseModel):
    shock_node: str
    shock_value: float
    horizon: int = 8


def create_app(db_path: str | Path = "data/warehouse/macrosim.duckdb") -> FastAPI:
    app = FastAPI(title="MacroSim Workbench API")

    @app.get("/graphs/{version}")
    def graph_summary(version: str) -> dict[str, int | str]:
        graph = DuckDBStore(db_path).load_graph(version)
        return {
            "version": graph.version,
            "node_count": len(graph.nodes),
            "edge_count": len(graph.edges),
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
