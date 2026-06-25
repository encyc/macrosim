# MacroSim Workbench MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a research-grade MacroSim Workbench MVP that imports the current reference graph, stores versioned model metadata, runs discrete-time shock propagation, and exposes the results through tests, CLI, API, and a lightweight UI.

**Architecture:** Start with a Python package whose core is independent from UI and storage choices. Use typed domain models, a CSV importer, a DuckDB-backed repository, NetworkX for graph traversal, and a deterministic propagation engine; API/UI layers call the same core services.

**Tech Stack:** Python 3.11+, pandas, duckdb, networkx, pydantic, typer, fastapi, streamlit, pytest.

---

## File Structure

Create this structure:

```text
.
├── pyproject.toml
├── README.md
├── PRODUCT_RESEARCH_AND_PRO_ARCHITECTURE.md
├── reference/
├── src/
│   └── macrosim/
│       ├── __init__.py
│       ├── cli.py
│       ├── api.py
│       ├── workbench_app.py
│       ├── domain/
│       │   ├── __init__.py
│       │   ├── enums.py
│       │   ├── graph.py
│       │   ├── scenario.py
│       │   └── simulation.py
│       ├── io/
│       │   ├── __init__.py
│       │   └── reference_importer.py
│       ├── storage/
│       │   ├── __init__.py
│       │   └── duckdb_store.py
│       ├── engine/
│       │   ├── __init__.py
│       │   ├── identities.py
│       │   └── propagation.py
│       └── reporting/
│           ├── __init__.py
│           └── scenario_report.py
├── tests/
│   ├── conftest.py
│   ├── fixtures/
│   │   ├── mini_edges.csv
│   │   └── mini_nodes.csv
│   ├── test_reference_importer.py
│   ├── test_duckdb_store.py
│   ├── test_propagation_engine.py
│   ├── test_cli.py
│   └── test_api.py
└── data/
    ├── warehouse/
    └── outputs/
```

Responsibilities:

- `domain/`: pure typed data structures, no file or database access.
- `io/`: parse current `reference/*.csv` into domain objects.
- `storage/`: persist model versions, scenarios, simulation runs, and result rows.
- `engine/`: execute identities and shock propagation.
- `reporting/`: turn simulation output into readable Markdown.
- `cli.py`: command line interface for importing, simulating, and reporting.
- `api.py`: FastAPI app for programmatic access.
- `workbench_app.py`: Streamlit research UI.

## Implementation Tasks

### Task 1: Project Skeleton And Dependencies

**Files:**
- Create: `pyproject.toml`
- Create: `src/macrosim/__init__.py`
- Create: `tests/conftest.py`
- Modify: `README.md`

- [x] **Step 1: Create `pyproject.toml`**

```toml
[build-system]
requires = ["hatchling>=1.25"]
build-backend = "hatchling.build"

[project]
name = "macrosim-workbench"
version = "0.1.0"
description = "Research-grade macroeconomic dynamic graph simulation workbench"
requires-python = ">=3.11"
dependencies = [
  "duckdb>=1.0",
  "fastapi>=0.115",
  "networkx>=3.3",
  "pandas>=2.2",
  "pydantic>=2.8",
  "streamlit>=1.37",
  "typer>=0.12",
  "uvicorn>=0.30"
]

[project.optional-dependencies]
dev = [
  "httpx>=0.27",
  "pytest>=8.3",
  "pytest-cov>=5.0"
]

[project.scripts]
macrosim = "macrosim.cli:app"

[tool.pytest.ini_options]
testpaths = ["tests"]
pythonpath = ["src"]
addopts = "-q"

[tool.hatch.build.targets.wheel]
packages = ["src/macrosim"]
```

- [x] **Step 2: Create package marker**

```python
"""MacroSim Workbench core package."""

__all__ = ["__version__"]

__version__ = "0.1.0"
```

- [x] **Step 3: Create pytest fixture file**

```python
from pathlib import Path


def fixture_path(name: str) -> Path:
    return Path(__file__).parent / "fixtures" / name
```

- [x] **Step 4: Update `README.md` with developer commands**

Add this section after the file list:

```markdown
## MVP 开发命令

```bash
python -m venv .venv
source .venv/bin/activate
python -m pip install -e ".[dev]"
pytest
macrosim import-reference --nodes reference/macro_nodes.csv --edges reference/macro_edges.csv --db data/warehouse/macrosim.duckdb
```
```

- [x] **Step 5: Install dependencies**

Run:

```bash
python -m pip install -e ".[dev]"
```

Expected: command exits with code `0`.

- [x] **Step 6: Run empty test suite**

Run:

```bash
pytest
```

Expected: pytest starts successfully and reports no tests or zero failures.

- [x] **Step 7: Commit**

```bash
git add pyproject.toml README.md src/macrosim/__init__.py tests/conftest.py
git commit -m "chore: initialize macrosim python package"
```

If the repository is not under git, record this in the task notes and continue without committing.

### Task 2: Domain Models

**Files:**
- Create: `src/macrosim/domain/__init__.py`
- Create: `src/macrosim/domain/enums.py`
- Create: `src/macrosim/domain/graph.py`
- Create: `src/macrosim/domain/scenario.py`
- Create: `src/macrosim/domain/simulation.py`
- Test: `tests/test_reference_importer.py`

- [x] **Step 1: Write domain import expectations**

Create the top of `tests/test_reference_importer.py`:

```python
from macrosim.domain.enums import Confidence, RelationClass, Sign
from macrosim.domain.graph import Edge, MacroGraph, Node


def test_domain_models_accept_core_graph_values():
    node = Node(
        node_id="household_income",
        name_zh="居民收入",
        category="household",
        node_class="flow",
        observable=True,
    )
    edge = Edge(
        edge_id="income_to_consumption",
        source="household_income",
        target="household_consumption",
        relation_class=RelationClass.BEHAVIORAL,
        sign=Sign.POSITIVE,
        confidence=Confidence.MEDIUM,
        strength=0.7,
        lag_distribution={"0Q": 0.4, "1Q": 0.6},
    )
    graph = MacroGraph(nodes={node.node_id: node}, edges=[edge], version="test_v1")

    assert graph.nodes["household_income"].observable is True
    assert graph.edges[0].lag_distribution == {"0Q": 0.4, "1Q": 0.6}
```

- [x] **Step 2: Run test to verify it fails**

Run:

```bash
pytest tests/test_reference_importer.py::test_domain_models_accept_core_graph_values -q
```

Expected: FAIL with `ModuleNotFoundError` or missing domain classes.

- [x] **Step 3: Implement enums**

```python
from enum import StrEnum


class Confidence(StrEnum):
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"


class Sign(StrEnum):
    POSITIVE = "positive"
    NEGATIVE = "negative"
    NONLINEAR = "nonlinear"
    STATE_DEPENDENT = "state_dependent"


class RelationClass(StrEnum):
    IDENTITY = "identity"
    BEHAVIORAL = "behavioral"
    POLICY_RULE = "policy_rule"
    PROXY = "proxy"
    HYPOTHESIS = "hypothesis"
```

- [x] **Step 4: Implement graph domain models**

```python
from pydantic import BaseModel, Field

from macrosim.domain.enums import Confidence, RelationClass, Sign


class Node(BaseModel):
    node_id: str
    name_zh: str
    category: str
    node_class: str
    frequency: str | None = None
    unit: str | None = None
    observable: bool = False
    source_hint: str | None = None
    description: str | None = None
    confidence: Confidence = Confidence.MEDIUM


class Edge(BaseModel):
    edge_id: str
    source: str
    target: str
    relation_class: RelationClass
    sign: Sign
    channel: str | None = None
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
```

- [x] **Step 5: Implement scenario models**

```python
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
```

- [x] **Step 6: Implement simulation result models**

```python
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
```

- [x] **Step 7: Export domain classes**

```python
from macrosim.domain.enums import Confidence, RelationClass, Sign
from macrosim.domain.graph import Edge, MacroGraph, Node
from macrosim.domain.scenario import Scenario, Shock
from macrosim.domain.simulation import NodeResponse, PropagationEvent, SimulationRun

__all__ = [
    "Confidence",
    "Edge",
    "MacroGraph",
    "Node",
    "NodeResponse",
    "PropagationEvent",
    "RelationClass",
    "Scenario",
    "Shock",
    "Sign",
    "SimulationRun",
]
```

- [x] **Step 8: Run test**

Run:

```bash
pytest tests/test_reference_importer.py::test_domain_models_accept_core_graph_values -q
```

Expected: PASS.

- [x] **Step 9: Commit**

```bash
git add src/macrosim/domain tests/test_reference_importer.py
git commit -m "feat: add macrosim domain models"
```

### Task 3: Reference CSV Importer

**Files:**
- Create: `tests/fixtures/mini_nodes.csv`
- Create: `tests/fixtures/mini_edges.csv`
- Create: `src/macrosim/io/__init__.py`
- Create: `src/macrosim/io/reference_importer.py`
- Modify: `tests/test_reference_importer.py`

- [x] **Step 1: Create mini node fixture**

```csv
id,name_zh,category,sub_category,node_type,frequency,unit,weight_or_share,source_hint,observable,description,confidence,notes
household_income,居民收入,household,income,flow,quarterly,CNY,,,Y,,high,
household_consumption,居民消费,household,consumption,flow,quarterly,CNY,,,Y,,high,
enterprise_revenue,企业收入,enterprise,revenue,flow,quarterly,CNY,,,Y,,medium,
```

- [x] **Step 2: Create mini edge fixture**

```csv
edge_id,source,target,relation_type,channel,sign,direction,lag_periods,weight,formula,frequency,confidence,extraction_basis,note
E1,household_income,household_consumption,consumption,income_to_consumption,positive,source_to_target,0-1Q,0.7,,,high,manual,
E2,household_consumption,enterprise_revenue,industry_chain,demand_to_revenue,positive,source_to_target,0Q,1.0,,,medium,manual,
```

- [x] **Step 3: Add importer tests**

Append to `tests/test_reference_importer.py`:

```python
from tests.conftest import fixture_path
from macrosim.io.reference_importer import load_reference_graph


def test_load_reference_graph_maps_nodes_edges_and_lags():
    graph = load_reference_graph(
        nodes_path=fixture_path("mini_nodes.csv"),
        edges_path=fixture_path("mini_edges.csv"),
        version="mini_v1",
    )

    assert graph.version == "mini_v1"
    assert set(graph.nodes) == {
        "household_income",
        "household_consumption",
        "enterprise_revenue",
    }
    assert graph.nodes["household_income"].observable is True
    assert graph.edges[0].relation_class == RelationClass.BEHAVIORAL
    assert graph.edges[0].strength == 0.7
    assert graph.edges[0].lag_distribution == {"0Q": 0.5, "1Q": 0.5}
    assert graph.validate_endpoints() == []
```

- [x] **Step 4: Run importer test to verify it fails**

Run:

```bash
pytest tests/test_reference_importer.py::test_load_reference_graph_maps_nodes_edges_and_lags -q
```

Expected: FAIL with missing importer module.

- [x] **Step 5: Implement importer**

```python
from pathlib import Path

import pandas as pd

from macrosim.domain.enums import Confidence, RelationClass, Sign
from macrosim.domain.graph import Edge, MacroGraph, Node


RELATION_MAP = {
    "accounting_identity": RelationClass.IDENTITY,
    "policy_response": RelationClass.POLICY_RULE,
    "policy_target": RelationClass.POLICY_RULE,
    "policy_constraint": RelationClass.POLICY_RULE,
    "proxy_indicator": RelationClass.PROXY,
    "price_adjustment": RelationClass.BEHAVIORAL,
    "liquidity": RelationClass.BEHAVIORAL,
    "fiscal_revenue": RelationClass.BEHAVIORAL,
    "fiscal_expenditure": RelationClass.BEHAVIORAL,
    "industry_chain": RelationClass.BEHAVIORAL,
    "asset_market": RelationClass.BEHAVIORAL,
    "consumption": RelationClass.BEHAVIORAL,
    "price_transmission": RelationClass.BEHAVIORAL,
    "price_profit_inventory": RelationClass.BEHAVIORAL,
}


def _clean(value: object) -> str | None:
    if value is None:
        return None
    if pd.isna(value):
        return None
    text = str(value).strip()
    return text or None


def _bool_observable(value: object) -> bool:
    return (_clean(value) or "").upper() == "Y"


def _confidence(value: object) -> Confidence:
    text = (_clean(value) or "medium").lower()
    return Confidence(text) if text in {"high", "medium", "low"} else Confidence.MEDIUM


def _sign(value: object) -> Sign:
    text = (_clean(value) or "positive").lower()
    if text == "negative":
        return Sign.NEGATIVE
    if text in {"nonlinear", "state_dependent"}:
        return Sign(text)
    return Sign.POSITIVE


def _relation_class(value: object, confidence: Confidence) -> RelationClass:
    relation_type = (_clean(value) or "").lower()
    if confidence == Confidence.LOW:
        return RelationClass.HYPOTHESIS
    return RELATION_MAP.get(relation_type, RelationClass.HYPOTHESIS)


def parse_lag_distribution(raw: object) -> dict[str, float]:
    text = _clean(raw)
    if not text:
        return {"0Q": 1.0}
    normalized = text.replace("M", "Q")
    if "-" in normalized:
        start, end = normalized.split("-", 1)
        start_i = int(start.replace("Q", ""))
        end_i = int(end.replace("Q", ""))
        keys = [f"{i}Q" for i in range(start_i, end_i + 1)]
        weight = 1.0 / len(keys)
        return {key: weight for key in keys}
    return {normalized: 1.0}


def load_reference_graph(nodes_path: str | Path, edges_path: str | Path, version: str) -> MacroGraph:
    nodes_df = pd.read_csv(nodes_path, encoding="utf-8-sig").fillna("")
    edges_df = pd.read_csv(edges_path, encoding="utf-8-sig").fillna("")

    nodes: dict[str, Node] = {}
    for row in nodes_df.to_dict("records"):
        node_id = _clean(row["id"])
        if node_id is None:
            continue
        nodes[node_id] = Node(
            node_id=node_id,
            name_zh=_clean(row.get("name_zh")) or node_id,
            category=_clean(row.get("category")) or "unknown",
            node_class=_clean(row.get("node_type")) or "indicator",
            frequency=_clean(row.get("frequency")),
            unit=_clean(row.get("unit")),
            observable=_bool_observable(row.get("observable")),
            source_hint=_clean(row.get("source_hint")),
            description=_clean(row.get("description")),
            confidence=_confidence(row.get("confidence")),
        )

    edges: list[Edge] = []
    for row in edges_df.to_dict("records"):
        edge_confidence = _confidence(row.get("confidence"))
        edge_id = _clean(row.get("edge_id"))
        if edge_id is None:
            continue
        edges.append(
            Edge(
                edge_id=edge_id,
                source=_clean(row.get("source")) or "",
                target=_clean(row.get("target")) or "",
                relation_class=_relation_class(row.get("relation_type"), edge_confidence),
                sign=_sign(row.get("sign")),
                channel=_clean(row.get("channel")),
                strength=float(_clean(row.get("weight")) or 1.0),
                lag_distribution=parse_lag_distribution(row.get("lag_periods")),
                confidence=edge_confidence,
                formula=_clean(row.get("formula")),
                note=_clean(row.get("note")),
            )
        )

    return MacroGraph(nodes=nodes, edges=edges, version=version)
```

- [x] **Step 6: Export importer**

```python
from macrosim.io.reference_importer import load_reference_graph, parse_lag_distribution

__all__ = ["load_reference_graph", "parse_lag_distribution"]
```

- [x] **Step 7: Run importer tests**

Run:

```bash
pytest tests/test_reference_importer.py -q
```

Expected: PASS.

- [x] **Step 8: Validate full reference graph**

Run:

```bash
python - <<'PY'
from macrosim.io.reference_importer import load_reference_graph
graph = load_reference_graph("reference/macro_nodes.csv", "reference/macro_edges.csv", "reference_v1")
print(len(graph.nodes), len(graph.edges), graph.validate_endpoints()[:3])
PY
```

Expected output starts with:

```text
159 208 []
```

- [x] **Step 9: Commit**

```bash
git add src/macrosim/io tests/fixtures tests/test_reference_importer.py
git commit -m "feat: import reference macro graph"
```

### Task 4: DuckDB Model Store

**Files:**
- Create: `src/macrosim/storage/__init__.py`
- Create: `src/macrosim/storage/duckdb_store.py`
- Create: `tests/test_duckdb_store.py`

- [x] **Step 1: Write storage tests**

```python
from macrosim.io.reference_importer import load_reference_graph
from macrosim.storage.duckdb_store import DuckDBStore
from tests.conftest import fixture_path


def test_duckdb_store_saves_and_loads_graph(tmp_path):
    graph = load_reference_graph(
        fixture_path("mini_nodes.csv"),
        fixture_path("mini_edges.csv"),
        version="mini_v1",
    )
    db_path = tmp_path / "macrosim.duckdb"
    store = DuckDBStore(db_path)

    store.initialize()
    store.save_graph(graph)
    loaded = store.load_graph("mini_v1")

    assert loaded.version == "mini_v1"
    assert len(loaded.nodes) == 3
    assert len(loaded.edges) == 2
    assert loaded.edges[0].lag_distribution == {"0Q": 0.5, "1Q": 0.5}
```

- [x] **Step 2: Run storage test to verify it fails**

Run:

```bash
pytest tests/test_duckdb_store.py -q
```

Expected: FAIL with missing store module.

- [x] **Step 3: Implement DuckDB store**

```python
from pathlib import Path

import duckdb

from macrosim.domain.graph import Edge, MacroGraph, Node


class DuckDBStore:
    def __init__(self, db_path: str | Path):
        self.db_path = str(db_path)

    def _connect(self) -> duckdb.DuckDBPyConnection:
        return duckdb.connect(self.db_path)

    def initialize(self) -> None:
        with self._connect() as con:
            con.execute(
                """
                CREATE TABLE IF NOT EXISTS nodes (
                  graph_version VARCHAR,
                  node_id VARCHAR,
                  payload JSON,
                  PRIMARY KEY (graph_version, node_id)
                )
                """
            )
            con.execute(
                """
                CREATE TABLE IF NOT EXISTS edges (
                  graph_version VARCHAR,
                  edge_id VARCHAR,
                  payload JSON,
                  PRIMARY KEY (graph_version, edge_id)
                )
                """
            )
            con.execute(
                """
                CREATE TABLE IF NOT EXISTS simulation_runs (
                  run_id VARCHAR PRIMARY KEY,
                  graph_version VARCHAR,
                  scenario_id VARCHAR,
                  payload JSON
                )
                """
            )

    def save_graph(self, graph: MacroGraph) -> None:
        with self._connect() as con:
            con.execute("DELETE FROM nodes WHERE graph_version = ?", [graph.version])
            con.execute("DELETE FROM edges WHERE graph_version = ?", [graph.version])
            for node in graph.nodes.values():
                con.execute(
                    "INSERT INTO nodes VALUES (?, ?, ?)",
                    [graph.version, node.node_id, node.model_dump_json()],
                )
            for edge in graph.edges:
                con.execute(
                    "INSERT INTO edges VALUES (?, ?, ?)",
                    [graph.version, edge.edge_id, edge.model_dump_json()],
                )

    def load_graph(self, version: str) -> MacroGraph:
        with self._connect() as con:
            node_rows = con.execute(
                "SELECT payload FROM nodes WHERE graph_version = ? ORDER BY node_id",
                [version],
            ).fetchall()
            edge_rows = con.execute(
                "SELECT payload FROM edges WHERE graph_version = ? ORDER BY edge_id",
                [version],
            ).fetchall()

        nodes = {}
        for (payload,) in node_rows:
            node = Node.model_validate_json(payload)
            nodes[node.node_id] = node
        edges = [Edge.model_validate_json(payload) for (payload,) in edge_rows]
        return MacroGraph(nodes=nodes, edges=edges, version=version)
```

- [x] **Step 4: Export store**

```python
from macrosim.storage.duckdb_store import DuckDBStore

__all__ = ["DuckDBStore"]
```

- [x] **Step 5: Run storage tests**

Run:

```bash
pytest tests/test_duckdb_store.py -q
```

Expected: PASS.

- [x] **Step 6: Commit**

```bash
git add src/macrosim/storage tests/test_duckdb_store.py
git commit -m "feat: add duckdb model store"
```

### Task 5: Propagation Engine

**Files:**
- Create: `src/macrosim/engine/__init__.py`
- Create: `src/macrosim/engine/propagation.py`
- Create: `tests/test_propagation_engine.py`

- [x] **Step 1: Write propagation tests**

```python
from macrosim.domain.enums import Confidence, RelationClass, Sign
from macrosim.domain.graph import Edge, MacroGraph, Node
from macrosim.domain.scenario import Scenario, Shock
from macrosim.engine.propagation import PropagationEngine


def test_propagation_engine_applies_lags_and_path_contributions():
    graph = MacroGraph(
        version="toy_v1",
        nodes={
            "income": Node(node_id="income", name_zh="收入", category="household", node_class="flow"),
            "consumption": Node(node_id="consumption", name_zh="消费", category="household", node_class="flow"),
            "revenue": Node(node_id="revenue", name_zh="收入", category="enterprise", node_class="flow"),
        },
        edges=[
            Edge(
                edge_id="e1",
                source="income",
                target="consumption",
                relation_class=RelationClass.BEHAVIORAL,
                sign=Sign.POSITIVE,
                strength=0.8,
                lag_distribution={"0Q": 0.25, "1Q": 0.75},
                confidence=Confidence.HIGH,
            ),
            Edge(
                edge_id="e2",
                source="consumption",
                target="revenue",
                relation_class=RelationClass.BEHAVIORAL,
                sign=Sign.POSITIVE,
                strength=1.0,
                lag_distribution={"0Q": 1.0},
                confidence=Confidence.HIGH,
            ),
        ],
    )
    scenario = Scenario(
        scenario_id="income_shock",
        name_zh="收入冲击",
        horizon=4,
        shocks=[Shock(node_id="income", start_period="0Q", path={"0Q": 10.0})],
    )

    result = PropagationEngine(graph).run(scenario)

    assert result.responses["income"].values == [10.0, 0.0, 0.0, 0.0]
    assert result.responses["consumption"].values == [2.0, 6.0, 0.0, 0.0]
    assert result.responses["revenue"].values == [2.0, 6.0, 0.0, 0.0]
    assert result.events[0].source == "income"
    assert result.events[0].target == "consumption"
```

- [x] **Step 2: Run propagation test to verify it fails**

Run:

```bash
pytest tests/test_propagation_engine.py -q
```

Expected: FAIL with missing propagation module.

- [x] **Step 3: Implement propagation engine**

```python
from collections import defaultdict, deque
from uuid import uuid4

import networkx as nx

from macrosim.domain.enums import Sign
from macrosim.domain.graph import Edge, MacroGraph
from macrosim.domain.scenario import Scenario
from macrosim.domain.simulation import NodeResponse, PropagationEvent, SimulationRun


def _lag_to_index(lag_key: str) -> int:
    return int(lag_key.replace("Q", "").replace("M", ""))


class PropagationEngine:
    def __init__(self, graph: MacroGraph, include_low_confidence: bool = False):
        self.graph = graph
        self.include_low_confidence = include_low_confidence
        self.nx_graph = self._build_graph()

    def _build_graph(self) -> nx.DiGraph:
        nx_graph = nx.DiGraph()
        for node_id in self.graph.nodes:
            nx_graph.add_node(node_id)
        for edge in self.graph.edges:
            if edge.confidence == "low" and not self.include_low_confidence:
                continue
            nx_graph.add_edge(edge.source, edge.target, edge=edge)
        return nx_graph

    def run(self, scenario: Scenario) -> SimulationRun:
        responses = {
            node_id: [0.0 for _ in range(scenario.horizon)]
            for node_id in self.graph.nodes
        }
        events: list[PropagationEvent] = []
        queue: deque[tuple[int, str, float, list[str]]] = deque()

        for shock in scenario.shocks:
            for period_key, value in shock.path.items():
                period_index = _lag_to_index(period_key)
                if period_index < scenario.horizon:
                    responses[shock.node_id][period_index] += value
                    queue.append((period_index, shock.node_id, value, [shock.node_id]))

        while queue:
            period_index, source, source_delta, path = queue.popleft()
            if period_index >= scenario.horizon:
                continue
            for _, target, data in self.nx_graph.out_edges(source, data=True):
                edge: Edge = data["edge"]
                sign_multiplier = -1.0 if edge.sign == Sign.NEGATIVE else 1.0
                for lag_key, lag_weight in edge.lag_distribution.items():
                    target_period = period_index + _lag_to_index(lag_key)
                    if target_period >= scenario.horizon:
                        continue
                    contribution = source_delta * edge.strength * lag_weight * sign_multiplier
                    if contribution == 0:
                        continue
                    responses[target][target_period] += contribution
                    next_path = [*path, target]
                    events.append(
                        PropagationEvent(
                            period_index=target_period,
                            source=source,
                            target=target,
                            edge_id=edge.edge_id,
                            contribution=contribution,
                            path=next_path,
                        )
                    )
                    if target not in path:
                        queue.append((target_period, target, contribution, next_path))

        return SimulationRun(
            run_id=f"sim_{uuid4().hex[:12]}",
            graph_version=self.graph.version,
            scenario_id=scenario.scenario_id,
            horizon=scenario.horizon,
            responses={
                node_id: NodeResponse(node_id=node_id, values=values)
                for node_id, values in responses.items()
            },
            events=events,
        )
```

- [x] **Step 4: Export engine**

```python
from macrosim.engine.propagation import PropagationEngine

__all__ = ["PropagationEngine"]
```

- [x] **Step 5: Run propagation tests**

Run:

```bash
pytest tests/test_propagation_engine.py -q
```

Expected: PASS.

- [x] **Step 6: Commit**

```bash
git add src/macrosim/engine tests/test_propagation_engine.py
git commit -m "feat: add discrete shock propagation engine"
```

### Task 6: Scenario Report

**Files:**
- Create: `src/macrosim/reporting/__init__.py`
- Create: `src/macrosim/reporting/scenario_report.py`
- Modify: `tests/test_propagation_engine.py`

- [x] **Step 1: Add report test**

Append to `tests/test_propagation_engine.py`:

```python
from macrosim.reporting.scenario_report import render_markdown_report


def test_markdown_report_contains_top_responses():
    graph = MacroGraph(
        version="report_v1",
        nodes={
            "a": Node(node_id="a", name_zh="变量A", category="test", node_class="flow"),
            "b": Node(node_id="b", name_zh="变量B", category="test", node_class="flow"),
        },
        edges=[
            Edge(
                edge_id="ab",
                source="a",
                target="b",
                relation_class=RelationClass.BEHAVIORAL,
                sign=Sign.POSITIVE,
                strength=1.0,
            )
        ],
    )
    scenario = Scenario(
        scenario_id="s1",
        name_zh="测试场景",
        horizon=2,
        shocks=[Shock(node_id="a", start_period="0Q", path={"0Q": 3.0})],
    )
    result = PropagationEngine(graph).run(scenario)

    report = render_markdown_report(graph, scenario, result)

    assert "# 测试场景" in report
    assert "| 变量B | b | 3.0000 |" in report
```

- [x] **Step 2: Run report test to verify it fails**

Run:

```bash
pytest tests/test_propagation_engine.py::test_markdown_report_contains_top_responses -q
```

Expected: FAIL with missing reporting module.

- [x] **Step 3: Implement report renderer**

```python
from macrosim.domain.graph import MacroGraph
from macrosim.domain.scenario import Scenario
from macrosim.domain.simulation import SimulationRun


def render_markdown_report(graph: MacroGraph, scenario: Scenario, result: SimulationRun) -> str:
    totals = []
    for node_id, response in result.responses.items():
        total = sum(response.values)
        if abs(total) > 1e-12:
            node = graph.nodes.get(node_id)
            name = node.name_zh if node else node_id
            totals.append((abs(total), name, node_id, total))
    totals.sort(reverse=True)

    lines = [
        f"# {scenario.name_zh}",
        "",
        f"- Scenario ID: `{scenario.scenario_id}`",
        f"- Graph version: `{result.graph_version}`",
        f"- Horizon: `{result.horizon}`",
        f"- Propagation events: `{len(result.events)}`",
        "",
        "## Top Responses",
        "",
        "| Name | Node | Total response |",
        "|---|---:|---:|",
    ]
    for _, name, node_id, total in totals[:10]:
        lines.append(f"| {name} | {node_id} | {total:.4f} |")

    lines.extend(["", "## Propagation Events", "", "| Period | Source | Target | Contribution |", "|---:|---|---|---:|"])
    for event in result.events[:50]:
        lines.append(
            f"| {event.period_index} | {event.source} | {event.target} | {event.contribution:.4f} |"
        )
    return "\n".join(lines) + "\n"
```

- [x] **Step 4: Export reporting function**

```python
from macrosim.reporting.scenario_report import render_markdown_report

__all__ = ["render_markdown_report"]
```

- [x] **Step 5: Run propagation and report tests**

Run:

```bash
pytest tests/test_propagation_engine.py -q
```

Expected: PASS.

- [x] **Step 6: Commit**

```bash
git add src/macrosim/reporting tests/test_propagation_engine.py
git commit -m "feat: add scenario markdown reports"
```

### Task 7: CLI For Import And Simulation

**Files:**
- Create: `src/macrosim/cli.py`
- Create: `tests/test_cli.py`

- [ ] **Step 1: Write CLI test**

```python
from typer.testing import CliRunner

from macrosim.cli import app
from tests.conftest import fixture_path


def test_cli_import_and_simulate(tmp_path):
    runner = CliRunner()
    db_path = tmp_path / "macrosim.duckdb"

    import_result = runner.invoke(
        app,
        [
            "import-reference",
            "--nodes",
            str(fixture_path("mini_nodes.csv")),
            "--edges",
            str(fixture_path("mini_edges.csv")),
            "--db",
            str(db_path),
            "--version",
            "mini_v1",
        ],
    )
    assert import_result.exit_code == 0
    assert "Imported 3 nodes and 2 edges" in import_result.output

    simulate_result = runner.invoke(
        app,
        [
            "simulate",
            "--db",
            str(db_path),
            "--version",
            "mini_v1",
            "--shock-node",
            "household_income",
            "--shock-value",
            "10",
            "--horizon",
            "4",
        ],
    )
    assert simulate_result.exit_code == 0
    assert "# Manual shock: household_income" in simulate_result.output
    assert "居民消费" in simulate_result.output
```

- [ ] **Step 2: Run CLI test to verify it fails**

Run:

```bash
pytest tests/test_cli.py -q
```

Expected: FAIL with missing CLI module.

- [ ] **Step 3: Implement CLI**

```python
from pathlib import Path

import typer

from macrosim.domain.scenario import Scenario, Shock
from macrosim.engine.propagation import PropagationEngine
from macrosim.io.reference_importer import load_reference_graph
from macrosim.reporting.scenario_report import render_markdown_report
from macrosim.storage.duckdb_store import DuckDBStore

app = typer.Typer(help="MacroSim Workbench command line tools")


@app.command("import-reference")
def import_reference(
    nodes: Path = typer.Option(..., exists=True),
    edges: Path = typer.Option(..., exists=True),
    db: Path = typer.Option(...),
    version: str = typer.Option("reference_v1"),
) -> None:
    graph = load_reference_graph(nodes, edges, version=version)
    missing = graph.validate_endpoints()
    if missing:
        raise typer.BadParameter("; ".join(missing[:5]))
    store = DuckDBStore(db)
    store.initialize()
    store.save_graph(graph)
    typer.echo(f"Imported {len(graph.nodes)} nodes and {len(graph.edges)} edges as {version}")


@app.command("simulate")
def simulate(
    db: Path = typer.Option(..., exists=True),
    version: str = typer.Option(...),
    shock_node: str = typer.Option(...),
    shock_value: float = typer.Option(...),
    horizon: int = typer.Option(8),
) -> None:
    store = DuckDBStore(db)
    graph = store.load_graph(version)
    scenario = Scenario(
        scenario_id=f"manual_{shock_node}",
        name_zh=f"Manual shock: {shock_node}",
        horizon=horizon,
        shocks=[Shock(node_id=shock_node, start_period="0Q", path={"0Q": shock_value})],
    )
    result = PropagationEngine(graph).run(scenario)
    typer.echo(render_markdown_report(graph, scenario, result))
```

- [ ] **Step 4: Run CLI tests**

Run:

```bash
pytest tests/test_cli.py -q
```

Expected: PASS.

- [ ] **Step 5: Run CLI on full reference graph**

Run:

```bash
mkdir -p data/warehouse data/outputs
macrosim import-reference --nodes reference/macro_nodes.csv --edges reference/macro_edges.csv --db data/warehouse/macrosim.duckdb --version reference_v1
macrosim simulate --db data/warehouse/macrosim.duckdb --version reference_v1 --shock-node m2 --shock-value 1 --horizon 8 > data/outputs/m2_shock_report.md
```

Expected:

```text
Imported 159 nodes and 208 edges as reference_v1
```

Expected file: `data/outputs/m2_shock_report.md` contains `# Manual shock: m2`.

- [ ] **Step 6: Commit**

```bash
git add src/macrosim/cli.py tests/test_cli.py data/outputs/.gitkeep data/warehouse/.gitkeep
git commit -m "feat: add macrosim cli import and simulate commands"
```

### Task 8: FastAPI Read And Simulate Endpoints

**Files:**
- Create: `src/macrosim/api.py`
- Create: `tests/test_api.py`

- [ ] **Step 1: Write API tests**

```python
from fastapi.testclient import TestClient

from macrosim.api import create_app
from macrosim.io.reference_importer import load_reference_graph
from macrosim.storage.duckdb_store import DuckDBStore
from tests.conftest import fixture_path


def test_api_graph_summary_and_simulation(tmp_path):
    db_path = tmp_path / "macrosim.duckdb"
    graph = load_reference_graph(
        fixture_path("mini_nodes.csv"),
        fixture_path("mini_edges.csv"),
        "mini_v1",
    )
    store = DuckDBStore(db_path)
    store.initialize()
    store.save_graph(graph)

    client = TestClient(create_app(db_path))

    summary = client.get("/graphs/mini_v1")
    assert summary.status_code == 200
    assert summary.json() == {
        "version": "mini_v1",
        "node_count": 3,
        "edge_count": 2,
    }

    response = client.post(
        "/graphs/mini_v1/simulate",
        json={"shock_node": "household_income", "shock_value": 10.0, "horizon": 4},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["scenario_id"] == "api_household_income"
    assert body["responses"]["household_consumption"]["values"] == [3.5, 3.5, 0.0, 0.0]
```

- [ ] **Step 2: Run API test to verify it fails**

Run:

```bash
pytest tests/test_api.py -q
```

Expected: FAIL with missing API module.

- [ ] **Step 3: Implement API**

```python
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
```

- [ ] **Step 4: Run API tests**

Run:

```bash
pytest tests/test_api.py -q
```

Expected: PASS.

- [ ] **Step 5: Smoke test API startup**

Run:

```bash
python - <<'PY'
from macrosim.api import create_app
app = create_app("data/warehouse/macrosim.duckdb")
print(app.title)
PY
```

Expected:

```text
MacroSim Workbench API
```

- [ ] **Step 6: Commit**

```bash
git add src/macrosim/api.py tests/test_api.py
git commit -m "feat: add macrosim fastapi endpoints"
```

### Task 9: Streamlit Research Workbench

**Files:**
- Create: `src/macrosim/workbench_app.py`
- Modify: `README.md`

- [ ] **Step 1: Create Streamlit app**

```python
from pathlib import Path

import pandas as pd
import streamlit as st

from macrosim.domain.scenario import Scenario, Shock
from macrosim.engine.propagation import PropagationEngine
from macrosim.reporting.scenario_report import render_markdown_report
from macrosim.storage.duckdb_store import DuckDBStore


st.set_page_config(page_title="MacroSim Workbench", layout="wide")
st.title("MacroSim Workbench")

db_path = Path(st.sidebar.text_input("DuckDB path", "data/warehouse/macrosim.duckdb"))
version = st.sidebar.text_input("Graph version", "reference_v1")
horizon = st.sidebar.number_input("Horizon", min_value=1, max_value=40, value=8)

store = DuckDBStore(db_path)
try:
    graph = store.load_graph(version)
except Exception as exc:
    st.error(f"Cannot load graph `{version}` from `{db_path}`: {exc}")
    st.stop()

st.metric("Nodes", len(graph.nodes))
st.metric("Edges", len(graph.edges))

node_options = sorted(graph.nodes)
shock_node = st.selectbox("Shock node", node_options)
shock_value = st.number_input("Shock value", value=1.0)

if st.button("Run simulation", type="primary"):
    scenario = Scenario(
        scenario_id=f"ui_{shock_node}",
        name_zh=f"UI shock: {shock_node}",
        horizon=int(horizon),
        shocks=[Shock(node_id=shock_node, start_period="0Q", path={"0Q": float(shock_value)})],
    )
    result = PropagationEngine(graph).run(scenario)
    totals = []
    for node_id, response in result.responses.items():
        total = sum(response.values)
        if abs(total) > 1e-12:
            totals.append(
                {
                    "node_id": node_id,
                    "name_zh": graph.nodes[node_id].name_zh,
                    "total_response": total,
                }
            )
    st.subheader("Top responses")
    st.dataframe(pd.DataFrame(totals).sort_values("total_response", key=abs, ascending=False))
    st.subheader("Report")
    st.markdown(render_markdown_report(graph, scenario, result))
```

- [ ] **Step 2: Add UI command to README**

Add this command to `README.md` under MVP commands:

```bash
streamlit run src/macrosim/workbench_app.py
```

- [ ] **Step 3: Smoke test Streamlit module imports**

Run:

```bash
python - <<'PY'
import importlib.util
spec = importlib.util.find_spec("macrosim.workbench_app")
print(spec is not None)
PY
```

Expected:

```text
True
```

- [ ] **Step 4: Commit**

```bash
git add src/macrosim/workbench_app.py README.md
git commit -m "feat: add streamlit research workbench"
```

### Task 10: Documentation And MVP Acceptance

**Files:**
- Create: `docs/MVP_ACCEPTANCE.md`
- Modify: `README.md`

- [ ] **Step 1: Create MVP acceptance document**

```markdown
# MacroSim Workbench MVP Acceptance

## Scope

The MVP imports the reference macro graph, stores it as a versioned model, runs deterministic discrete-time shock propagation, and exposes results through CLI, API, Markdown reports, and Streamlit.

## Acceptance Checks

| Check | Command | Expected |
|---|---|---|
| Test suite | `pytest` | All tests pass |
| Import full graph | `macrosim import-reference --nodes reference/macro_nodes.csv --edges reference/macro_edges.csv --db data/warehouse/macrosim.duckdb --version reference_v1` | Imports 159 nodes and 208 edges |
| Run shock report | `macrosim simulate --db data/warehouse/macrosim.duckdb --version reference_v1 --shock-node m2 --shock-value 1 --horizon 8` | Markdown report with top responses |
| API startup | `uvicorn macrosim.api:app --reload` | API serves `/docs` |
| UI startup | `streamlit run src/macrosim/workbench_app.py` | Workbench loads graph summary |

## Known MVP Limits

- The first engine is linear and deterministic.
- Low-confidence edges are excluded unless explicitly enabled in code.
- Month and quarter lags are both represented as integer steps in MVP propagation.
- Accounting identities are imported but not yet solved as formula constraints.
- Real time series ingestion is outside the MVP.
```

- [ ] **Step 2: Add architecture note to README**

Add this section after `建模建议`:

```markdown
## MVP 系统方向

当前 CSV/YAML/Excel 文件作为导入导出和人工审阅格式保留。MVP 的系统核心会迁移到 Python package、DuckDB 模型仓库、NetworkX 图传播引擎、CLI/API/UI 三个入口，并用 `docs/MVP_ACCEPTANCE.md` 定义验收标准。
```

- [ ] **Step 3: Run full verification**

Run:

```bash
pytest
macrosim import-reference --nodes reference/macro_nodes.csv --edges reference/macro_edges.csv --db data/warehouse/macrosim.duckdb --version reference_v1
macrosim simulate --db data/warehouse/macrosim.duckdb --version reference_v1 --shock-node m2 --shock-value 1 --horizon 8 > data/outputs/m2_shock_report.md
```

Expected:

```text
all tests pass
Imported 159 nodes and 208 edges as reference_v1
```

Expected file: `data/outputs/m2_shock_report.md` exists and contains a Markdown table.

- [ ] **Step 4: Commit**

```bash
git add README.md docs/MVP_ACCEPTANCE.md data/outputs/m2_shock_report.md
git commit -m "docs: add macrosim mvp acceptance criteria"
```

## Self-Review

Spec coverage:

- Product architecture requires moving beyond Excel/YAML: covered by DuckDB store, domain models, CLI, API, UI.
- Research-grade MVP requires importing current graph: covered by Task 3 and Task 7.
- Dynamic graph simulation requires propagation with lag and contribution events: covered by Task 5.
- Scenario/reporting workflow requires readable outputs: covered by Task 6 and Task 7.
- Workbench direction requires UI: covered by Task 9.
- Professional engineering requires tests and acceptance criteria: covered in every task and Task 10.

Placeholder scan:

- The plan contains concrete file paths, commands, expected outputs, and implementation snippets for each task.

Type consistency:

- `Node`, `Edge`, `MacroGraph`, `Scenario`, `Shock`, `SimulationRun`, `NodeResponse`, and `PropagationEvent` are introduced before use.
- CLI, API, reporting, and UI all call `PropagationEngine.run(scenario)` and use the same domain models.

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-06-25-macrosim-workbench-mvp.md`. Two execution options:

**1. Subagent-Driven (recommended)** - Dispatch a fresh subagent per task, review between tasks, fast iteration.

**2. Inline Execution** - Execute tasks in this session using executing-plans, batch execution with checkpoints.

Which approach?
