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
