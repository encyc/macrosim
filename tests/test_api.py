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
