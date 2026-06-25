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
