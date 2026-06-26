# Reference Graph Workbench Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a Streamlit Reference Graph workbench that exposes nodes, edges, local relationships, and simulation propagation events.

**Architecture:** Add a small testable presentation module that converts `MacroGraph` and `SimulationRun` objects into DataFrames and Mermaid text. Keep Streamlit focused on page layout, filters, controls, and rendering.

**Tech Stack:** Python 3.11+, pandas, Streamlit, pytest, existing MacroSim domain models.

---

## File Structure

- Create `src/macrosim/reporting/graph_tables.py`
  - Owns all graph and simulation presentation transforms.
  - Does not import Streamlit.
  - Returns pandas DataFrames and Mermaid source strings.
- Create `tests/test_graph_tables.py`
  - Tests presentation transforms using existing `tests/fixtures/mini_nodes.csv` and `tests/fixtures/mini_edges.csv`.
- Modify `src/macrosim/workbench_app.py`
  - Adds Overview, Reference Graph, and Simulation tabs.
  - Uses helper functions from `graph_tables.py`.
  - Keeps existing simulation behavior, with richer event tables.

## Task 1: Graph Node And Edge Tables

**Files:**
- Create: `src/macrosim/reporting/graph_tables.py`
- Create: `tests/test_graph_tables.py`

- [ ] **Step 1: Write the failing tests**

Add this content to `tests/test_graph_tables.py`:

```python
from macrosim.io.reference_importer import load_reference_graph
from macrosim.reporting.graph_tables import edges_dataframe, nodes_dataframe
from tests.conftest import fixture_path


def mini_graph():
    return load_reference_graph(
        fixture_path("mini_nodes.csv"),
        fixture_path("mini_edges.csv"),
        "mini_v1",
    )


def test_nodes_dataframe_includes_review_columns_and_chinese_names():
    df = nodes_dataframe(mini_graph())

    assert list(df.columns) == [
        "node_id",
        "name_zh",
        "category",
        "sub_category",
        "node_class",
        "frequency",
        "unit",
        "observable",
        "confidence",
        "notes",
    ]
    income_row = df.loc[df["node_id"] == "household_income"].iloc[0]
    assert income_row["name_zh"] == "居民收入"
    assert income_row["category"] == "household"
    assert income_row["observable"] is True
    assert income_row["confidence"] == "high"


def test_edges_dataframe_resolves_source_and_target_names():
    df = edges_dataframe(mini_graph())

    assert list(df.columns) == [
        "edge_id",
        "source",
        "source_name",
        "target",
        "target_name",
        "relation_class",
        "relation_type",
        "channel",
        "sign",
        "strength",
        "lag_distribution",
        "confidence",
        "formula",
        "note",
    ]
    edge_row = df.loc[df["edge_id"] == "E1"].iloc[0]
    assert edge_row["source"] == "household_income"
    assert edge_row["source_name"] == "居民收入"
    assert edge_row["target"] == "household_consumption"
    assert edge_row["target_name"] == "居民消费"
    assert edge_row["sign"] == "positive"
    assert edge_row["strength"] == 0.7
    assert edge_row["lag_distribution"] == "0Q:0.5, 1Q:0.5"
```

- [ ] **Step 2: Run tests to verify they fail**

Run:

```bash
.venv/bin/python -m pytest tests/test_graph_tables.py -q
```

Expected: collection fails with `ModuleNotFoundError: No module named 'macrosim.reporting.graph_tables'`.

- [ ] **Step 3: Implement minimal table helpers**

Create `src/macrosim/reporting/graph_tables.py`:

```python
from __future__ import annotations

import pandas as pd

from macrosim.domain.graph import Edge, MacroGraph, Node


def _enum_value(value: object) -> str:
    return getattr(value, "value", str(value))


def _optional_text(value: object) -> str:
    return "" if value is None else str(value)


def _lag_text(edge: Edge) -> str:
    return ", ".join(
        f"{lag}:{weight:g}" for lag, weight in sorted(edge.lag_distribution.items())
    )


def nodes_dataframe(graph: MacroGraph) -> pd.DataFrame:
    rows = []
    for node in graph.nodes.values():
        rows.append(
            {
                "node_id": node.node_id,
                "name_zh": node.name_zh,
                "category": node.category,
                "sub_category": _optional_text(node.sub_category),
                "node_class": node.node_class,
                "frequency": _optional_text(node.frequency),
                "unit": _optional_text(node.unit),
                "observable": bool(node.observable),
                "confidence": _enum_value(node.confidence),
                "notes": _optional_text(node.notes),
            }
        )
    return pd.DataFrame(rows).sort_values(["category", "node_id"]).reset_index(drop=True)


def edges_dataframe(graph: MacroGraph) -> pd.DataFrame:
    rows = []
    for edge in graph.edges:
        source = graph.nodes.get(edge.source)
        target = graph.nodes.get(edge.target)
        rows.append(_edge_row(edge, source, target))
    return pd.DataFrame(rows).sort_values("edge_id").reset_index(drop=True)


def _edge_row(edge: Edge, source: Node | None, target: Node | None) -> dict[str, object]:
    return {
        "edge_id": edge.edge_id,
        "source": edge.source,
        "source_name": source.name_zh if source else "",
        "target": edge.target,
        "target_name": target.name_zh if target else "",
        "relation_class": _enum_value(edge.relation_class),
        "relation_type": _optional_text(edge.relation_type),
        "channel": _optional_text(edge.channel),
        "sign": _enum_value(edge.sign),
        "strength": edge.strength,
        "lag_distribution": _lag_text(edge),
        "confidence": _enum_value(edge.confidence),
        "formula": _optional_text(edge.formula),
        "note": _optional_text(edge.note),
    }
```

- [ ] **Step 4: Run tests to verify they pass**

Run:

```bash
.venv/bin/python -m pytest tests/test_graph_tables.py -q
```

Expected: `2 passed`.

## Task 2: Adjacency And Local Mermaid Subgraph

**Files:**
- Modify: `src/macrosim/reporting/graph_tables.py`
- Modify: `tests/test_graph_tables.py`

- [ ] **Step 1: Write the failing tests**

Append these tests to `tests/test_graph_tables.py`:

```python
from macrosim.reporting.graph_tables import adjacency_dataframes, local_mermaid_graph


def test_adjacency_dataframes_split_upstream_and_downstream_edges():
    upstream, downstream = adjacency_dataframes(mini_graph(), "household_consumption")

    assert upstream["edge_id"].tolist() == ["E1"]
    assert upstream["source"].tolist() == ["household_income"]
    assert downstream["edge_id"].tolist() == ["E2"]
    assert downstream["target"].tolist() == ["enterprise_revenue"]


def test_local_mermaid_graph_includes_selected_node_relationships():
    mermaid = local_mermaid_graph(mini_graph(), "household_consumption")

    assert mermaid.startswith("graph LR")
    assert '"household_income<br/>居民收入"' in mermaid
    assert '"household_consumption<br/>居民消费"' in mermaid
    assert '"enterprise_revenue<br/>企业收入"' in mermaid
    assert "-->|E1 positive 0Q:0.5, 1Q:0.5|" in mermaid
    assert "-->|E2 positive 0Q:1|" in mermaid


def test_local_mermaid_graph_respects_edge_cap():
    mermaid = local_mermaid_graph(mini_graph(), "household_consumption", max_edges=1)

    assert mermaid.count("-->") == 1
```

- [ ] **Step 2: Run tests to verify they fail**

Run:

```bash
.venv/bin/python -m pytest tests/test_graph_tables.py -q
```

Expected: import fails because `adjacency_dataframes` and `local_mermaid_graph` are not defined.

- [ ] **Step 3: Implement adjacency and Mermaid helpers**

Append to `src/macrosim/reporting/graph_tables.py`:

```python
def adjacency_dataframes(
    graph: MacroGraph,
    node_id: str,
) -> tuple[pd.DataFrame, pd.DataFrame]:
    upstream_rows = []
    downstream_rows = []
    for edge in graph.edges:
        source = graph.nodes.get(edge.source)
        target = graph.nodes.get(edge.target)
        row = _edge_row(edge, source, target)
        if edge.target == node_id:
            upstream_rows.append(row)
        if edge.source == node_id:
            downstream_rows.append(row)
    columns = list(edges_dataframe(graph).columns)
    upstream = pd.DataFrame(upstream_rows, columns=columns)
    downstream = pd.DataFrame(downstream_rows, columns=columns)
    return upstream.reset_index(drop=True), downstream.reset_index(drop=True)


def local_mermaid_graph(
    graph: MacroGraph,
    node_id: str,
    max_edges: int = 40,
) -> str:
    selected_edges = [
        edge
        for edge in graph.edges
        if edge.source == node_id or edge.target == node_id
    ][:max_edges]
    lines = ["graph LR"]
    for edge in selected_edges:
        source_label = _mermaid_label(graph, edge.source)
        target_label = _mermaid_label(graph, edge.target)
        edge_label = f"{edge.edge_id} {_enum_value(edge.sign)} {_lag_text(edge)}"
        lines.append(
            f'    {_mermaid_id(edge.source)}["{source_label}"] -->|{edge_label}| {_mermaid_id(edge.target)}["{target_label}"]'
        )
    if len(lines) == 1 and node_id in graph.nodes:
        lines.append(f'    {_mermaid_id(node_id)}["{_mermaid_label(graph, node_id)}"]')
    return "\n".join(lines)


def _mermaid_id(node_id: str) -> str:
    return "n_" + "".join(character if character.isalnum() else "_" for character in node_id)


def _mermaid_label(graph: MacroGraph, node_id: str) -> str:
    node = graph.nodes.get(node_id)
    if not node:
        return node_id
    return f"{node.node_id}<br/>{node.name_zh}"
```

- [ ] **Step 4: Run tests to verify they pass**

Run:

```bash
.venv/bin/python -m pytest tests/test_graph_tables.py -q
```

Expected: `5 passed`.

## Task 3: Simulation Presentation Tables

**Files:**
- Modify: `src/macrosim/reporting/graph_tables.py`
- Modify: `tests/test_graph_tables.py`

- [ ] **Step 1: Write the failing tests**

Append these imports and tests to `tests/test_graph_tables.py`:

```python
from macrosim.domain.simulation import NodeResponse, PropagationEvent, SimulationRun
from macrosim.reporting.graph_tables import (
    propagation_edge_summary_dataframe,
    propagation_events_dataframe,
    response_totals_dataframe,
)


def sample_run():
    return SimulationRun(
        run_id="sim_test",
        graph_version="mini_v1",
        scenario_id="scenario_test",
        horizon=4,
        responses={
            "household_income": NodeResponse(
                node_id="household_income",
                values=[10.0, 0.0, 0.0, 0.0],
            ),
            "household_consumption": NodeResponse(
                node_id="household_consumption",
                values=[3.5, 3.5, 0.0, 0.0],
            ),
            "enterprise_revenue": NodeResponse(
                node_id="enterprise_revenue",
                values=[3.5, 3.5, 0.0, 0.0],
            ),
        },
        events=[
            PropagationEvent(
                period_index=0,
                source="household_income",
                target="household_consumption",
                edge_id="E1",
                contribution=3.5,
                path=["household_income", "household_consumption"],
            ),
            PropagationEvent(
                period_index=1,
                source="household_income",
                target="household_consumption",
                edge_id="E1",
                contribution=3.5,
                path=["household_income", "household_consumption"],
            ),
            PropagationEvent(
                period_index=1,
                source="household_consumption",
                target="enterprise_revenue",
                edge_id="E2",
                contribution=3.5,
                path=[
                    "household_income",
                    "household_consumption",
                    "enterprise_revenue",
                ],
            ),
        ],
    )


def test_response_totals_dataframe_sorts_by_absolute_total_response():
    df = response_totals_dataframe(mini_graph(), sample_run())

    assert df["node_id"].tolist() == [
        "household_income",
        "household_consumption",
        "enterprise_revenue",
    ]
    assert df.loc[df["node_id"] == "household_consumption", "name_zh"].iloc[0] == "居民消费"
    assert df.loc[df["node_id"] == "household_consumption", "total_response"].iloc[0] == 7.0


def test_propagation_events_dataframe_includes_path_text():
    df = propagation_events_dataframe(sample_run())

    assert list(df.columns) == [
        "period",
        "source",
        "target",
        "edge_id",
        "contribution",
        "path",
    ]
    assert df.iloc[0]["period"] == 0
    assert df.iloc[0]["path"] == "household_income -> household_consumption"


def test_propagation_edge_summary_dataframe_aggregates_repeated_events():
    df = propagation_edge_summary_dataframe(sample_run())

    e1 = df.loc[df["edge_id"] == "E1"].iloc[0]
    assert e1["event_count"] == 2
    assert e1["total_contribution"] == 7.0
    assert e1["first_period"] == 0
    assert e1["last_period"] == 1
```

- [ ] **Step 2: Run tests to verify they fail**

Run:

```bash
.venv/bin/python -m pytest tests/test_graph_tables.py -q
```

Expected: import fails because the simulation table helpers are not defined.

- [ ] **Step 3: Implement simulation table helpers**

Append to `src/macrosim/reporting/graph_tables.py`:

```python
from macrosim.domain.simulation import SimulationRun


def response_totals_dataframe(graph: MacroGraph, result: SimulationRun) -> pd.DataFrame:
    rows = []
    for node_id, response in result.responses.items():
        total = sum(response.values)
        if abs(total) <= 1e-12:
            continue
        node = graph.nodes.get(node_id)
        rows.append(
            {
                "node_id": node_id,
                "name_zh": node.name_zh if node else "",
                "total_response": total,
                "absolute_total_response": abs(total),
            }
        )
    return (
        pd.DataFrame(rows)
        .sort_values("absolute_total_response", ascending=False)
        .drop(columns=["absolute_total_response"])
        .reset_index(drop=True)
    )


def propagation_events_dataframe(result: SimulationRun) -> pd.DataFrame:
    rows = []
    for event in result.events:
        rows.append(
            {
                "period": event.period_index,
                "source": event.source,
                "target": event.target,
                "edge_id": event.edge_id,
                "contribution": event.contribution,
                "path": " -> ".join(event.path),
            }
        )
    return pd.DataFrame(
        rows,
        columns=["period", "source", "target", "edge_id", "contribution", "path"],
    ).sort_values(["period", "edge_id"]).reset_index(drop=True)


def propagation_edge_summary_dataframe(result: SimulationRun) -> pd.DataFrame:
    events = propagation_events_dataframe(result)
    if events.empty:
        return pd.DataFrame(
            columns=[
                "source",
                "target",
                "edge_id",
                "event_count",
                "total_contribution",
                "first_period",
                "last_period",
            ]
        )
    return (
        events.groupby(["source", "target", "edge_id"], as_index=False)
        .agg(
            event_count=("contribution", "size"),
            total_contribution=("contribution", "sum"),
            first_period=("period", "min"),
            last_period=("period", "max"),
        )
        .sort_values("total_contribution", key=lambda series: series.abs(), ascending=False)
        .reset_index(drop=True)
    )
```

- [ ] **Step 4: Run tests to verify they pass**

Run:

```bash
.venv/bin/python -m pytest tests/test_graph_tables.py -q
```

Expected: `8 passed`.

## Task 4: Streamlit Tabs And Reference Graph UI

**Files:**
- Modify: `src/macrosim/workbench_app.py`

- [ ] **Step 1: Refactor imports and page setup**

Replace the import block in `src/macrosim/workbench_app.py` with:

```python
from __future__ import annotations

from pathlib import Path

import streamlit as st

from macrosim.domain.scenario import Scenario, Shock
from macrosim.engine.propagation import PropagationEngine
from macrosim.reporting.graph_tables import (
    adjacency_dataframes,
    edges_dataframe,
    local_mermaid_graph,
    nodes_dataframe,
    propagation_edge_summary_dataframe,
    propagation_events_dataframe,
    response_totals_dataframe,
)
from macrosim.reporting.scenario_report import render_markdown_report
from macrosim.storage.duckdb_store import DuckDBStore
```

- [ ] **Step 2: Replace inline page body with tabbed layout**

Replace everything after graph loading with:

```python
nodes_df = nodes_dataframe(graph)
edges_df = edges_dataframe(graph)

overview_tab, reference_tab, simulation_tab = st.tabs(
    ["Overview", "Reference Graph", "Simulation"]
)

with overview_tab:
    metric_cols = st.columns(4)
    metric_cols[0].metric("Nodes", len(graph.nodes))
    metric_cols[1].metric("Edges", len(graph.edges))
    metric_cols[2].metric("Categories", nodes_df["category"].nunique())
    metric_cols[3].metric("Relation types", edges_df["relation_type"].nunique())

    summary_cols = st.columns(2)
    with summary_cols[0]:
        st.subheader("Node categories")
        st.dataframe(
            nodes_df.groupby("category", as_index=False)
            .size()
            .rename(columns={"size": "node_count"})
            .sort_values("node_count", ascending=False),
            use_container_width=True,
        )
    with summary_cols[1]:
        st.subheader("Edge signs")
        st.dataframe(
            edges_df.groupby(["sign", "confidence"], as_index=False)
            .size()
            .rename(columns={"size": "edge_count"})
            .sort_values("edge_count", ascending=False),
            use_container_width=True,
        )

with reference_tab:
    filter_cols = st.columns(5)
    selected_categories = filter_cols[0].multiselect(
        "Node category",
        sorted(nodes_df["category"].dropna().unique()),
    )
    selected_node_confidence = filter_cols[1].multiselect(
        "Node confidence",
        sorted(nodes_df["confidence"].dropna().unique()),
    )
    observable_only = filter_cols[2].checkbox("Observable only")
    selected_edge_signs = filter_cols[3].multiselect(
        "Edge sign",
        sorted(edges_df["sign"].dropna().unique()),
    )
    selected_edge_confidence = filter_cols[4].multiselect(
        "Edge confidence",
        sorted(edges_df["confidence"].dropna().unique()),
    )

    filtered_nodes = nodes_df
    if selected_categories:
        filtered_nodes = filtered_nodes[filtered_nodes["category"].isin(selected_categories)]
    if selected_node_confidence:
        filtered_nodes = filtered_nodes[
            filtered_nodes["confidence"].isin(selected_node_confidence)
        ]
    if observable_only:
        filtered_nodes = filtered_nodes[filtered_nodes["observable"]]

    filtered_edges = edges_df
    if selected_edge_signs:
        filtered_edges = filtered_edges[filtered_edges["sign"].isin(selected_edge_signs)]
    if selected_edge_confidence:
        filtered_edges = filtered_edges[
            filtered_edges["confidence"].isin(selected_edge_confidence)
        ]

    st.subheader("Nodes")
    st.dataframe(filtered_nodes, use_container_width=True, hide_index=True)

    st.subheader("Edges")
    st.dataframe(filtered_edges, use_container_width=True, hide_index=True)

    node_options = sorted(graph.nodes)
    selected_node = st.selectbox("Inspect local node", node_options)
    upstream_df, downstream_df = adjacency_dataframes(graph, selected_node)
    relation_cols = st.columns(2)
    with relation_cols[0]:
        st.subheader("Upstream edges")
        st.dataframe(upstream_df, use_container_width=True, hide_index=True)
    with relation_cols[1]:
        st.subheader("Downstream edges")
        st.dataframe(downstream_df, use_container_width=True, hide_index=True)

    local_edge_count = len(upstream_df) + len(downstream_df)
    if local_edge_count > 40:
        st.caption("Local graph is capped at 40 edges for readability.")
    st.subheader("Local graph")
    st.markdown(f"```mermaid\n{local_mermaid_graph(graph, selected_node)}\n```")

with simulation_tab:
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

        st.subheader("Top responses")
        st.dataframe(
            response_totals_dataframe(graph, result),
            use_container_width=True,
            hide_index=True,
        )

        st.subheader("Propagation edge summary")
        st.dataframe(
            propagation_edge_summary_dataframe(result),
            use_container_width=True,
            hide_index=True,
        )

        st.subheader("Propagation events")
        st.dataframe(
            propagation_events_dataframe(result),
            use_container_width=True,
            hide_index=True,
        )

        st.subheader("Report")
        st.markdown(render_markdown_report(graph, scenario, result))
```

- [ ] **Step 3: Run targeted tests**

Run:

```bash
.venv/bin/python -m pytest tests/test_graph_tables.py tests/test_api.py tests/test_cli.py -q
```

Expected: all selected tests pass.

## Task 5: Full Verification

**Files:**
- No new files.

- [ ] **Step 1: Run the full test suite**

Run:

```bash
.venv/bin/python -m pytest
```

Expected: all tests pass. Existing FastAPI deprecation warning may remain.

- [ ] **Step 2: Import the reference graph**

Run:

```bash
.venv/bin/python -m macrosim.cli import-reference \
  --nodes reference/macro_nodes.csv \
  --edges reference/macro_edges.csv \
  --db data/warehouse/macrosim.duckdb
```

Expected:

```text
Imported 159 nodes and 208 edges as reference_v1
```

- [ ] **Step 3: Start Streamlit for manual inspection**

Run:

```bash
.venv/bin/python -m streamlit run src/macrosim/workbench_app.py \
  --server.address 127.0.0.1 \
  --server.port 8501
```

Expected: the app starts at `http://127.0.0.1:8501`.

- [ ] **Step 4: Manually verify the UI**

In the browser:

1. Open `http://127.0.0.1:8501`.
2. Confirm Overview shows node count `159` and edge count `208`.
3. Open Reference Graph.
4. Filter node category to `credit` and confirm the Nodes table changes.
5. Select `central_bank` in Inspect local node.
6. Confirm downstream edges include `claims_on_government`, `claims_on_banks`, `omo`, `required_reserves`, and `government_deposits`.
7. Confirm the Local graph Mermaid block renders text for the selected local relationships.
8. Open Simulation.
9. Run `central_bank` shock with value `1.0` and horizon `8`.
10. Confirm Top responses, Propagation edge summary, Propagation events, and Report all render.

- [ ] **Step 5: Commit implementation**

Run:

```bash
git add src/macrosim/reporting/graph_tables.py src/macrosim/workbench_app.py tests/test_graph_tables.py
git commit -m "feat: add reference graph workbench"
```

Expected: commit succeeds with the helper module, UI update, and tests.

## Self-Review

- Spec coverage: Overview summaries, node/edge tables, selected-node adjacency, local Mermaid graph, simulation top responses, propagation events, and propagation edge summary are covered.
- Placeholder scan: The plan contains concrete file paths, test code, implementation code, commands, and expected outcomes.
- Type consistency: Helper names match the spec and are used consistently in Streamlit and tests.
