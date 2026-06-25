from __future__ import annotations

from pathlib import Path

import duckdb

from macrosim.domain.graph import Edge, MacroGraph, Node


class DuckDBStore:
    def __init__(self, db_path: str | Path) -> None:
        self.db_path = Path(db_path)

    def initialize(self) -> None:
        with self._connect() as connection:
            connection.execute(
                """
                CREATE TABLE IF NOT EXISTS nodes (
                    graph_version VARCHAR,
                    node_id VARCHAR,
                    payload JSON
                )
                """
            )
            connection.execute(
                """
                CREATE TABLE IF NOT EXISTS edges (
                    graph_version VARCHAR,
                    edge_id VARCHAR,
                    payload JSON
                )
                """
            )
            connection.execute(
                """
                CREATE TABLE IF NOT EXISTS simulation_runs (
                    run_id VARCHAR,
                    graph_version VARCHAR,
                    scenario_id VARCHAR,
                    payload JSON
                )
                """
            )

    def save_graph(self, graph: MacroGraph) -> None:
        with self._connect() as connection:
            connection.execute(
                "DELETE FROM nodes WHERE graph_version = ?",
                [graph.version],
            )
            connection.execute(
                "DELETE FROM edges WHERE graph_version = ?",
                [graph.version],
            )
            connection.executemany(
                "INSERT INTO nodes VALUES (?, ?, ?)",
                [
                    (graph.version, node.node_id, node.model_dump_json())
                    for node in graph.nodes.values()
                ],
            )
            connection.executemany(
                "INSERT INTO edges VALUES (?, ?, ?)",
                [
                    (graph.version, edge.edge_id, edge.model_dump_json())
                    for edge in graph.edges
                ],
            )

    def load_graph(self, version: str) -> MacroGraph:
        with self._connect() as connection:
            node_rows = connection.execute(
                """
                SELECT payload
                FROM nodes
                WHERE graph_version = ?
                ORDER BY node_id
                """,
                [version],
            ).fetchall()
            edge_rows = connection.execute(
                """
                SELECT payload
                FROM edges
                WHERE graph_version = ?
                ORDER BY edge_id
                """,
                [version],
            ).fetchall()

        if not node_rows and not edge_rows:
            raise ValueError(f"No graph found for version {version}")

        nodes = {
            node.node_id: node
            for node in (Node.model_validate_json(row[0]) for row in node_rows)
        }
        edges = [Edge.model_validate_json(row[0]) for row in edge_rows]
        return MacroGraph(nodes=nodes, edges=edges, version=version)

    def _connect(self) -> duckdb.DuckDBPyConnection:
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        return duckdb.connect(str(self.db_path))
