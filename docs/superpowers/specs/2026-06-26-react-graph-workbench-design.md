# React Graph Workbench Design

## Goal

Replace the Streamlit graph browsing experience with a React-based interactive graph workbench that can display the macro reference graph, inspect node and edge attributes, and animate shock propagation one tick per second.

The existing Python domain model, DuckDB store, propagation engine, CLI, and FastAPI backend remain the source of truth. React becomes the primary interactive UI for graph exploration.

## Approved Direction

Use a focused graph-first UI:

- Default view starts from a selected shock node and shows its relevant local propagation neighborhood.
- Users can search, filter, and expand toward the full reference graph when needed.
- The canvas supports drag, pan, zoom, node selection, edge selection, and animated propagation playback.
- The full 159-node, 208-edge graph is available, but not the default first view because it is visually dense.

## Frontend Architecture

Create a new React application under `web/`.

Use:

- Vite for local development and build tooling.
- React + TypeScript for UI structure.
- React Flow for graph rendering, dragging, panning, zooming, selection, and edge styling.
- Plain CSS or lightweight CSS modules for layout; no heavy design system is needed for MVP.

Main UI regions:

1. **Top control bar**
   - Graph version selector, default `reference_v1`.
   - Shock node search/select.
   - Shock value input.
   - Horizon input.
   - Buttons: Load graph, Derive, Play/Pause, Reset.
   - Tick status display.

2. **Graph canvas**
   - Draggable nodes.
   - Directed edges.
   - Color and stroke differences for positive/negative signs, confidence, and active propagation.
   - Animated edge/node highlighting during derivation playback.
   - Initial layout can be deterministic and simple; users can drag nodes after load.

3. **Right detail panel**
   - When a node is selected: show id, Chinese name, category, subcategory, node class, frequency, unit, observable status, confidence, description, notes, and current response value.
   - When an edge is selected: show id, source, target, relation class/type, sign, channel, strength, lag distribution, confidence, formula, validation status, extraction basis, and note.
   - During playback: show current tick, active events, and current path text.

4. **Bottom event timeline**
   - Shows propagation events grouped by period.
   - Clicking a tick jumps playback to that tick.
   - Shows edge id, source, target, contribution, and path.

## Backend API

Extend FastAPI with graph workbench endpoints:

1. `GET /graphs/{version}/detail`
   - Returns full graph detail:
     - `version`
     - `nodes`
     - `edges`
   - Node objects include all fields needed by the detail panel.
   - Edge objects include all fields needed by the detail panel and visual encoding.

2. `POST /graphs/{version}/simulate`
   - Keep existing endpoint shape for request compatibility.
   - Response should remain `SimulationRun`-compatible.
   - Frontend derives playback frames from `events` and `responses`.

The frontend can request the full graph once, then locally filter to a neighborhood around the selected shock node. The backend does not need a graph-layout service in the MVP.

## Graph Display Behavior

Initial graph scope:

- When graph detail loads, choose `central_bank` if present; otherwise use the first node.
- Display the selected node plus a local neighborhood.
- Neighborhood MVP: one-hop incoming and outgoing edges for browsing; after simulation, include nodes and edges appearing in propagation events.

Node visual encoding:

- Label: Chinese name when present, otherwise node id.
- Secondary text: category.
- Border or badge: confidence.
- Different style for selected node, shock node, active propagation node, and nodes with nonzero response.

Edge visual encoding:

- Label includes edge id and sign.
- Positive edges use one color, negative edges another.
- Lower confidence edges use a lighter/dashed style.
- Active propagation edges are highlighted during playback.
- Edge detail panel shows formula and lag distribution even if the canvas label is compact.

## Propagation Playback

When the user clicks **Derive**:

1. Frontend calls `POST /graphs/{version}/simulate`.
2. Frontend groups returned `events` by `period_index`.
3. Playback starts at tick 0 and advances once per second.
4. At each tick:
   - Highlight active source nodes, target nodes, and edges for that period.
   - Update current response values on nodes.
   - Show active event rows and paths in the detail/timeline area.
5. Play/Pause toggles the interval.
6. Reset clears active playback highlighting and returns to tick 0.
7. Clicking a timeline tick jumps directly to that period.

The animation is explanatory, not a new simulation engine. Python remains responsible for propagation math.

## Data Flow

```mermaid
flowchart LR
    DuckDB["DuckDB graph store"] --> FastAPI["FastAPI API"]
    FastAPI --> React["React workbench"]
    React --> Canvas["React Flow canvas"]
    React --> Detail["Detail panel"]
    React --> Timeline["Tick timeline"]
    FastAPI --> Simulation["SimulationRun events/responses"]
    Simulation --> React
```

## Error Handling

- If graph detail fails, show an inline error in the React shell.
- If simulation fails, keep the current graph visible and show the error near the Derive button.
- If a selected node has no edges, show a single-node canvas and an empty timeline.
- If a playback tick has no events, advance normally and show no active edge.
- If a node or edge referenced by an event is missing from the graph detail payload, skip visual highlighting for that item but keep the event in the timeline.

## Testing

Backend:

- Test `GET /graphs/{version}/detail` returns nodes and edges with expected fields.
- Keep existing API simulation tests passing.

Frontend:

- Unit-test graph transformation helpers:
  - API graph payload to React Flow nodes/edges.
  - Local neighborhood filtering.
  - Simulation events grouped by tick.
  - Active node/edge id extraction for a tick.
- Use a minimal fixture matching the existing mini graph.

Manual verification:

- Start FastAPI.
- Start Vite.
- Load `reference_v1`.
- Confirm graph can pan, zoom, and drag nodes.
- Click a node and edge; confirm detail panel updates.
- Run derivation from `central_bank`.
- Confirm playback advances one tick per second and highlights propagation paths.

## Out Of Scope

- Replacing the Python propagation engine in TypeScript.
- Editing graph topology in the browser.
- Persisting dragged node positions.
- Neo4j integration.
- Production packaging or deployment.
- Complex force-directed layout tuning beyond a basic readable MVP layout.
