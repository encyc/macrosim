from __future__ import annotations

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
