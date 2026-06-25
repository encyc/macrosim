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
    assert loaded.nodes["household_income"].sub_category == "income"
    assert loaded.edges[0].lag_distribution == {"0Q": 0.5, "1Q": 0.5}
    assert loaded.edges[0].relation_type == "consumption"
    assert loaded.edges[0].direction == "source_to_target"
    assert loaded.edges[0].weight_raw == "0.7"
    assert loaded.edges[0].strength == 0.7
