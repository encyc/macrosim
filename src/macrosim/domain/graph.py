from pydantic import BaseModel, Field

from macrosim.domain.enums import Confidence, RelationClass, Sign


class Node(BaseModel):
    node_id: str
    name_zh: str
    category: str
    sub_category: str | None = None
    node_class: str
    frequency: str | None = None
    unit: str | None = None
    observable: bool = False
    weight_or_share: str | None = None
    source_hint: str | None = None
    description: str | None = None
    notes: str | None = None
    confidence: Confidence = Confidence.MEDIUM


class Edge(BaseModel):
    edge_id: str
    source: str
    target: str
    relation_class: RelationClass
    relation_type: str | None = None
    direction: str | None = None
    frequency: str | None = None
    extraction_basis: str | None = None
    sign: Sign
    channel: str | None = None
    weight_raw: str | None = None
    strength: float = 1.0
    lag_distribution: dict[str, float] = Field(default_factory=lambda: {"0Q": 1.0})
    confidence: Confidence = Confidence.MEDIUM
    validation_status: str = "untested"
    formula: str | None = None
    note: str | None = None


class MacroGraph(BaseModel):
    nodes: dict[str, Node]
    edges: list[Edge]
    version: str

    def validate_endpoints(self) -> list[str]:
        missing: list[str] = []
        for edge in self.edges:
            if edge.source not in self.nodes:
                missing.append(f"{edge.edge_id}: missing source {edge.source}")
            if edge.target not in self.nodes:
                missing.append(f"{edge.edge_id}: missing target {edge.target}")
        return missing
