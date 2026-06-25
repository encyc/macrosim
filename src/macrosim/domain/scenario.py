from pydantic import BaseModel, Field


class Shock(BaseModel):
    node_id: str
    start_period: str
    path: dict[str, float]


class Scenario(BaseModel):
    scenario_id: str
    name_zh: str
    horizon: int
    frequency: str = "Q"
    shocks: list[Shock] = Field(default_factory=list)
