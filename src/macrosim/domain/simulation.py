from pydantic import BaseModel, Field


class PropagationEvent(BaseModel):
    period_index: int
    source: str
    target: str
    edge_id: str
    contribution: float
    path: list[str]


class NodeResponse(BaseModel):
    node_id: str
    values: list[float]


class SimulationRun(BaseModel):
    run_id: str
    graph_version: str
    scenario_id: str
    horizon: int
    responses: dict[str, NodeResponse] = Field(default_factory=dict)
    events: list[PropagationEvent] = Field(default_factory=list)
