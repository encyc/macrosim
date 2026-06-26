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
    nodes_by_id = {node["id"]: node for node in body["nodes"]}
    assert nodes_by_id["household_income"] == {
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
    edges_by_id = {edge["id"]: edge for edge in body["edges"]}
    assert edges_by_id["E1"]["source"] == "household_income"
    assert edges_by_id["E1"]["target"] == "household_consumption"
    assert edges_by_id["E1"]["sign"] == "positive"
    assert edges_by_id["E1"]["strength"] == 0.7
    assert edges_by_id["E1"]["lag_distribution"] == {"0Q": 0.5, "1Q": 0.5}
    assert edges_by_id["E1"]["confidence"] == "high"


def test_api_project_and_graph_draft_lifecycle(tmp_path):
    db_path = tmp_path / "macrosim.duckdb"
    store = DuckDBStore(db_path)
    store.initialize()

    client = TestClient(create_app(db_path))

    created = client.post(
        "/projects",
        json={
            "name": "Macro policy workspace",
            "description": "Rete draft and simulation runs",
            "base_graph_version": "reference_v1",
        },
    )
    assert created.status_code == 200
    project = created.json()
    assert project["name"] == "Macro policy workspace"
    assert project["status"] == "draft"
    assert project["current_draft_id"] is None

    listed = client.get("/projects")
    assert listed.status_code == 200
    assert listed.json()["projects"][0]["id"] == project["id"]

    draft_response = client.post(
        f"/projects/{project['id']}/drafts",
        json={
            "name": "Core macro rete graph",
            "nodes": [
                {"id": "cb", "label": "央行", "type": "variable"},
                {"id": "bank", "label": "银行体系", "type": "transform"},
            ],
            "edges": [
                {"source": "cb", "target": "bank", "relation": "流动性"},
            ],
            "layout": {
                "zoom": 0.75,
                "nodes": {
                    "cb": {"x": 10, "y": 20},
                    "bank": {"x": 280, "y": 20},
                },
            },
        },
    )
    assert draft_response.status_code == 200
    draft = draft_response.json()
    assert draft["project_id"] == project["id"]
    assert draft["version"] == 1
    assert draft["nodes"][0]["label"] == "央行"
    assert draft["edges"][0]["relation"] == "流动性"

    updated_project = client.get(f"/projects/{project['id']}").json()
    assert updated_project["current_draft_id"] == draft["id"]

    drafts = client.get(f"/projects/{project['id']}/drafts")
    assert drafts.status_code == 200
    assert drafts.json()["drafts"][0]["id"] == draft["id"]

    detail = client.get(f"/projects/{project['id']}/drafts/{draft['id']}/detail")
    assert detail.status_code == 200
    detail_body = detail.json()
    assert detail_body["version"].startswith(f"project:{project['id']}:draft:{draft['id']}")
    nodes_by_id = {node["id"]: node for node in detail_body["nodes"]}
    assert nodes_by_id["cb"]["name_zh"] == "央行"
    assert nodes_by_id["cb"]["category"] == "draft_variable"
    assert nodes_by_id["cb"]["layout_position"] == {"x": 10.0, "y": 20.0}
    assert detail_body["edges"][0]["source"] == "cb"
    assert detail_body["edges"][0]["target"] == "bank"
    assert detail_body["edges"][0]["relation_type"] == "流动性"
    assert detail_body["edges"][0]["lag_distribution"] == {"1Q": 0.7, "2Q": 0.3}

    simulation = client.post(
        f"/projects/{project['id']}/drafts/{draft['id']}/simulate",
        json={"shock_node": "cb", "shock_value": 2.0, "horizon": 3},
    )
    assert simulation.status_code == 200
    simulation_body = simulation.json()
    assert simulation_body["graph_version"] == detail_body["version"]
    assert simulation_body["responses"]["cb"]["values"] == [2.0, 0.0, 0.0]
    assert simulation_body["responses"]["bank"]["values"] == [0.0, 1.4, 0.6]
    assert simulation_body["events"][0]["source"] == "cb"
    assert simulation_body["events"][0]["target"] == "bank"
    assert simulation_body["events"][0]["period_index"] == 1
