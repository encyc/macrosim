from __future__ import annotations

from pathlib import Path

import typer

from macrosim.domain.scenario import Scenario, Shock
from macrosim.engine.propagation import PropagationEngine
from macrosim.io.reference_importer import load_reference_graph
from macrosim.reporting.scenario_report import render_markdown_report
from macrosim.storage.duckdb_store import DuckDBStore

app = typer.Typer(help="MacroSim Workbench command line tools")


@app.command("import-reference")
def import_reference(
    nodes: Path = typer.Option(..., exists=True),
    edges: Path = typer.Option(..., exists=True),
    db: Path = typer.Option(...),
    version: str = typer.Option("reference_v1"),
) -> None:
    """Import a reference CSV graph into the DuckDB model store."""
    graph = load_reference_graph(nodes, edges, version=version)
    missing = graph.validate_endpoints()
    if missing:
        raise typer.BadParameter("; ".join(missing[:5]))
    store = DuckDBStore(db)
    store.initialize()
    store.save_graph(graph)
    typer.echo(f"Imported {len(graph.nodes)} nodes and {len(graph.edges)} edges as {version}")


@app.command("simulate")
def simulate(
    db: Path = typer.Option(..., exists=True),
    version: str = typer.Option(...),
    shock_node: str = typer.Option(...),
    shock_value: float = typer.Option(...),
    horizon: int = typer.Option(8),
) -> None:
    """Run a single-node shock simulation and print a Markdown report."""
    store = DuckDBStore(db)
    graph = store.load_graph(version)
    scenario = Scenario(
        scenario_id=f"manual_{shock_node}",
        name_zh=f"Manual shock: {shock_node}",
        horizon=horizon,
        shocks=[Shock(node_id=shock_node, start_period="0Q", path={"0Q": shock_value})],
    )
    result = PropagationEngine(graph).run(scenario)
    typer.echo(render_markdown_report(graph, scenario, result))


if __name__ == "__main__":
    app()
