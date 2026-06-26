# Reference Graph Workbench Design

## Goal

Add a Reference Graph section to the Streamlit MVP so users can inspect the imported macro graph, understand node-edge relationships, and connect simulation propagation events back to graph structure.

## Approved Approach

Use the integrated graph workbench approach:

- Show full reference graph data through filterable node and edge tables.
- Show a focused selected-node view for upstream and downstream relationships.
- Show a small selected-node Mermaid subgraph for 1-2 hop context.
- After a simulation runs, show top responses and propagation events in structured tables, including source, target, edge id, contribution, period, and path.

This is intentionally not a full Neo4j-style whole-graph canvas in the MVP. With 159 nodes and 208 edges, a full graph canvas is likely to be visually dense and less useful for explanation. The MVP should render focused subgraphs around a selected node or shock node.

## User Experience

The Streamlit page should have tabs:

1. **Overview**
   - Metrics for node count and edge count.
   - Category summary and relation/sign/confidence summaries.

2. **Reference Graph**
   - Filters for node category, node confidence, observability, edge sign, and edge confidence.
   - Node table with id, Chinese name, category, subcategory, node class, frequency, unit, observable, confidence, and notes.
   - Edge table with edge id, source, target, source name, target name, relation class, channel, sign, strength, lag distribution, confidence, formula, and note.
   - Selected node control.
   - Upstream and downstream tables for the selected node.
   - A Mermaid subgraph for the selected node's local neighborhood, capped to avoid unreadable output.

3. **Simulation**
   - Existing shock controls: shock node, shock value, horizon.
   - Top response table sorted by absolute total response.
   - Propagation event table sorted by period and absolute contribution.
   - A propagation edge summary grouped by source, target, and edge id.

## Data Flow

The app loads `MacroGraph` from `DuckDBStore` using the selected database path and graph version.

Graph presentation helpers convert the domain objects into pandas DataFrames:

- `nodes_dataframe(graph)`
- `edges_dataframe(graph)`
- `adjacency_dataframes(graph, node_id)`
- `local_mermaid_graph(graph, node_id, depth=1, max_edges=40)`
- `response_totals_dataframe(graph, result)`
- `propagation_events_dataframe(result)`
- `propagation_edge_summary_dataframe(result)`

The Streamlit app should call these helpers instead of building table dictionaries inline. This keeps presentation data testable outside Streamlit.

## Error Handling

- If the graph cannot be loaded, keep the existing `st.error` and `st.stop` behavior.
- If filters produce no rows, show an empty DataFrame rather than failing.
- If the selected node has no incoming or outgoing edges, show empty adjacency tables.
- If the local subgraph would exceed the cap, render the capped graph and display a short note in the app.
- If a simulation produces no propagation events, show an empty event table and keep the Markdown report available.

## Testing

Add focused unit tests for the presentation helpers:

- Node DataFrame includes expected columns and Chinese names.
- Edge DataFrame includes resolved source and target names.
- Adjacency helper separates upstream and downstream edges.
- Mermaid helper includes selected local relationships and respects edge caps.
- Propagation event DataFrame includes period, source, target, contribution, edge id, and path text.
- Propagation edge summary aggregates repeated propagation events.

Keep existing CLI, API, storage, and propagation tests passing.

## Out Of Scope

- Full interactive graph canvas.
- Dragging, editing, or writing graph changes back to reference CSV files.
- Time-series calibration, statistical validation, or edge-weight estimation.
- Neo4j integration.
