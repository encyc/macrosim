# React Graph Workbench Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a React + React Flow graph workbench backed by the existing FastAPI graph and simulation API.

**Architecture:** FastAPI exposes full graph detail and simulation results from DuckDB. A new `web/` Vite React app fetches graph detail, renders a draggable React Flow graph, shows node/edge details, and animates propagation events one tick per second.

**Tech Stack:** Python/FastAPI/Pydantic/DuckDB, React, TypeScript, Vite, React Flow, Vitest, Testing Library.

---

## File Structure

- Modify `src/macrosim/api.py`
  - Add CORS middleware for local Vite development.
  - Add `GET /graphs/{version}/detail`.
  - Serialize node and edge attributes for React detail panels.
- Modify `tests/test_api.py`
  - Add coverage for graph detail payload.
- Create `web/`
  - Vite React TypeScript app.
  - `src/api.ts`: backend client.
  - `src/types.ts`: graph and simulation payload types.
  - `src/graph.ts`: pure graph transformation and playback helpers.
  - `src/App.tsx`: shell, controls, React Flow canvas, detail panel, timeline.
  - `src/App.css`: application styling.
  - `src/graph.test.ts`: Vitest unit tests.

## Task 1: Backend Graph Detail API

**Files:**
- Modify `tests/test_api.py`
- Modify `src/macrosim/api.py`

- [ ] **Step 1: Write failing API test**

Add a test to `tests/test_api.py`:

```python
def test_api_graph_detail_returns_node_and_edge_attributes(tmp_path):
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

    response = client.get("/graphs/mini_v1/detail")

    assert response.status_code == 200
    body = response.json()
    assert body["version"] == "mini_v1"
    assert body["nodes"][0] == {
        "id": "household_income",
        "name_zh": "居民收入",
        "category": "household",
        "sub_category": "income",
        "node_class": "flow",
        "frequency": "quarterly",
        "unit": "CNY",
        "observable": True,
        "weight_or_share": None,
        "source_hint": None,
        "description": None,
        "notes": None,
        "confidence": "high",
    }
    assert body["edges"][0]["id"] == "E1"
    assert body["edges"][0]["source"] == "household_income"
    assert body["edges"][0]["target"] == "household_consumption"
    assert body["edges"][0]["sign"] == "positive"
    assert body["edges"][0]["strength"] == 0.7
    assert body["edges"][0]["lag_distribution"] == {"0Q": 0.5, "1Q": 0.5}
    assert body["edges"][0]["confidence"] == "high"
```

- [ ] **Step 2: Run test and verify failure**

Run:

```bash
.venv/bin/python -m pytest tests/test_api.py::test_api_graph_detail_returns_node_and_edge_attributes -q
```

Expected: fails with `404 Not Found`.

- [ ] **Step 3: Implement graph detail endpoint**

Update `src/macrosim/api.py`:

```python
from fastapi.middleware.cors import CORSMiddleware
```

Inside `create_app`, after `app = FastAPI(...)`, add:

```python
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
```

Add helper functions near `create_app`:

```python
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
```

Inside `create_app`, add:

```python
    @app.get("/graphs/{version}/detail")
    def graph_detail(version: str) -> dict:
        graph = DuckDBStore(db_path).load_graph(version)
        return {
            "version": graph.version,
            "nodes": [_node_payload(node) for node in graph.nodes.values()],
            "edges": [_edge_payload(edge) for edge in graph.edges],
        }
```

- [ ] **Step 4: Run API tests**

Run:

```bash
.venv/bin/python -m pytest tests/test_api.py -q
```

Expected: all API tests pass.

## Task 2: Scaffold React App

**Files:**
- Create `web/package.json`
- Create `web/index.html`
- Create `web/tsconfig.json`
- Create `web/tsconfig.node.json`
- Create `web/vite.config.ts`
- Create `web/src/main.tsx`
- Create `web/src/App.tsx`
- Create `web/src/App.css`

- [ ] **Step 1: Create Vite package files**

Create `web/package.json`:

```json
{
  "name": "macrosim-graph-workbench",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite --host 127.0.0.1",
    "build": "tsc -b && vite build",
    "test": "vitest run"
  },
  "dependencies": {
    "@xyflow/react": "^12.8.4",
    "react": "^19.1.0",
    "react-dom": "^19.1.0"
  },
  "devDependencies": {
    "@testing-library/react": "^16.3.0",
    "@types/react": "^19.1.8",
    "@types/react-dom": "^19.1.6",
    "@vitejs/plugin-react": "^4.6.0",
    "jsdom": "^26.1.0",
    "typescript": "^5.8.3",
    "vite": "^7.0.0",
    "vitest": "^3.2.4"
  }
}
```

Create the remaining Vite boilerplate files with React TypeScript defaults.

- [ ] **Step 2: Install dependencies**

Run:

```bash
cd web && npm install
```

Expected: `node_modules` and `package-lock.json` are created.

- [ ] **Step 3: Add web ignores**

Ensure root `.gitignore` contains:

```gitignore
web/node_modules/
web/dist/
```

- [ ] **Step 4: Verify scaffold builds**

Run:

```bash
cd web && npm run build
```

Expected: Vite build succeeds.

## Task 3: Frontend Graph And Playback Helpers

**Files:**
- Create `web/src/types.ts`
- Create `web/src/graph.ts`
- Create `web/src/graph.test.ts`

- [ ] **Step 1: Write helper tests first**

Create tests covering:

- `chooseInitialNodeId` prefers `central_bank`.
- `buildVisibleGraph` returns selected node plus one-hop neighbors before simulation.
- `buildVisibleGraph` includes propagation event nodes and edges after simulation.
- `groupEventsByTick` groups events by period.
- `activeIdsForTick` returns active source ids, target ids, and edge ids.
- `responseValueAtTick` sums response values through the current tick.

- [ ] **Step 2: Run tests and verify failure**

Run:

```bash
cd web && npm test
```

Expected: tests fail because helper module is not implemented.

- [ ] **Step 3: Implement helpers**

Implement typed pure functions in `web/src/graph.ts`.

- [ ] **Step 4: Run tests and verify pass**

Run:

```bash
cd web && npm test
```

Expected: graph helper tests pass.

## Task 4: React Flow Workbench UI

**Files:**
- Modify `web/src/App.tsx`
- Modify `web/src/App.css`
- Create `web/src/api.ts`

- [ ] **Step 1: Implement API client**

`web/src/api.ts` exports:

- `fetchGraphDetail(version: string)`
- `runSimulation(version: string, request: SimulationRequest)`

Default backend URL: `http://127.0.0.1:8000`.

- [ ] **Step 2: Implement shell and controls**

`App.tsx` should render:

- top control bar
- React Flow canvas
- detail panel
- timeline

- [ ] **Step 3: Implement selection details**

Node click and edge click populate the right panel with all relevant attributes.

- [ ] **Step 4: Implement derivation playback**

Derive calls the simulation endpoint, groups events, resets tick to 0, and starts one-second playback. Play/Pause and Reset update interval state.

- [ ] **Step 5: Build frontend**

Run:

```bash
cd web && npm run build
```

Expected: TypeScript and Vite build pass.

## Task 5: End-To-End Verification

**Files:**
- No new source files beyond previous tasks.

- [ ] **Step 1: Run backend tests**

Run:

```bash
.venv/bin/python -m pytest
```

Expected: all Python tests pass.

- [ ] **Step 2: Import reference graph**

Run:

```bash
.venv/bin/python -m macrosim.cli import-reference \
  --nodes reference/macro_nodes.csv \
  --edges reference/macro_edges.csv \
  --db data/warehouse/macrosim.duckdb
```

Expected: `Imported 159 nodes and 208 edges as reference_v1`.

- [ ] **Step 3: Start FastAPI**

Run:

```bash
.venv/bin/python -m uvicorn macrosim.api:app --host 127.0.0.1 --port 8000
```

Expected: API serves `http://127.0.0.1:8000/graphs/reference_v1/detail`.

- [ ] **Step 4: Start React app**

Run:

```bash
cd web && npm run dev
```

Expected: Vite serves `http://127.0.0.1:5173`.

- [ ] **Step 5: Browser verification**

Open `http://127.0.0.1:5173` and verify:

- graph loads
- nodes can be dragged
- canvas can pan/zoom
- node click opens node details
- edge click opens edge details
- Derive starts one-second tick playback
- active propagation nodes and edges highlight
- timeline tick click jumps playback

- [ ] **Step 6: Commit implementation**

Run:

```bash
git add src/macrosim/api.py tests/test_api.py web .gitignore
git commit -m "feat: add react graph workbench"
```

Expected: implementation commit succeeds.

## Self-Review

- Spec coverage: The plan covers FastAPI graph detail, React Flow graph rendering, draggable graph interactions, detail panels, propagation playback, tests, and manual verification.
- Placeholder scan: No TBD/TODO placeholders; broad UI tasks are bounded by explicit files, commands, and expected outcomes.
- Type consistency: Backend payload fields match frontend type names and planned tests.
