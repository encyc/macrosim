from __future__ import annotations

import json
from pathlib import Path
from typing import Any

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
            connection.execute(
                """
                CREATE TABLE IF NOT EXISTS projects (
                    project_id VARCHAR PRIMARY KEY,
                    name VARCHAR,
                    description VARCHAR,
                    base_graph_version VARCHAR,
                    current_draft_id VARCHAR,
                    status VARCHAR,
                    created_at VARCHAR,
                    updated_at VARCHAR,
                    payload JSON
                )
                """
            )
            connection.execute(
                """
                CREATE TABLE IF NOT EXISTS graph_drafts (
                    draft_id VARCHAR PRIMARY KEY,
                    project_id VARCHAR,
                    name VARCHAR,
                    version INTEGER,
                    status VARCHAR,
                    source VARCHAR,
                    nodes_json JSON,
                    edges_json JSON,
                    layout_json JSON,
                    created_at VARCHAR,
                    updated_at VARCHAR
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

    def create_project(self, project: dict[str, Any]) -> dict[str, Any]:
        with self._connect() as connection:
            connection.execute(
                """
                INSERT INTO projects
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                [
                    project["id"],
                    project["name"],
                    project.get("description"),
                    project["base_graph_version"],
                    project.get("current_draft_id"),
                    project["status"],
                    project["created_at"],
                    project["updated_at"],
                    json.dumps(project),
                ],
            )
        return project

    def list_projects(self) -> list[dict[str, Any]]:
        with self._connect() as connection:
            rows = connection.execute(
                """
                SELECT payload
                FROM projects
                ORDER BY updated_at DESC, created_at DESC
                """
            ).fetchall()
        return [json.loads(row[0]) for row in rows]

    def get_project(self, project_id: str) -> dict[str, Any] | None:
        with self._connect() as connection:
            row = connection.execute(
                """
                SELECT payload
                FROM projects
                WHERE project_id = ?
                """,
                [project_id],
            ).fetchone()
        return None if row is None else json.loads(row[0])

    def save_graph_draft(
        self,
        *,
        project_id: str,
        draft: dict[str, Any],
        project_updated_at: str,
    ) -> dict[str, Any]:
        with self._connect() as connection:
            latest_version = connection.execute(
                """
                SELECT COALESCE(MAX(version), 0)
                FROM graph_drafts
                WHERE project_id = ?
                """,
                [project_id],
            ).fetchone()[0]
            version = int(latest_version) + 1
            draft["version"] = version
            connection.execute(
                """
                INSERT INTO graph_drafts
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                [
                    draft["id"],
                    project_id,
                    draft["name"],
                    version,
                    draft["status"],
                    draft["source"],
                    json.dumps(draft["nodes"]),
                    json.dumps(draft["edges"]),
                    json.dumps(draft.get("layout", {})),
                    draft["created_at"],
                    draft["updated_at"],
                ],
            )
            project = self.get_project(project_id)
            if project is not None:
                project["current_draft_id"] = draft["id"]
                project["updated_at"] = project_updated_at
                connection.execute(
                    """
                    UPDATE projects
                    SET current_draft_id = ?, updated_at = ?, payload = ?
                    WHERE project_id = ?
                    """,
                    [draft["id"], project_updated_at, json.dumps(project), project_id],
                )
        return draft

    def list_graph_drafts(self, project_id: str) -> list[dict[str, Any]]:
        with self._connect() as connection:
            rows = connection.execute(
                """
                SELECT draft_id, project_id, name, version, status, source,
                       nodes_json, edges_json, layout_json, created_at, updated_at
                FROM graph_drafts
                WHERE project_id = ?
                ORDER BY version DESC
                """,
                [project_id],
            ).fetchall()
        return [
            {
                "id": row[0],
                "project_id": row[1],
                "name": row[2],
                "version": row[3],
                "status": row[4],
                "source": row[5],
                "nodes": json.loads(row[6]),
                "edges": json.loads(row[7]),
                "layout": json.loads(row[8]),
                "created_at": row[9],
                "updated_at": row[10],
            }
            for row in rows
        ]

    def get_graph_draft(self, project_id: str, draft_id: str) -> dict[str, Any] | None:
        with self._connect() as connection:
            row = connection.execute(
                """
                SELECT draft_id, project_id, name, version, status, source,
                       nodes_json, edges_json, layout_json, created_at, updated_at
                FROM graph_drafts
                WHERE project_id = ? AND draft_id = ?
                """,
                [project_id, draft_id],
            ).fetchone()
        if row is None:
            return None
        return {
            "id": row[0],
            "project_id": row[1],
            "name": row[2],
            "version": row[3],
            "status": row[4],
            "source": row[5],
            "nodes": json.loads(row[6]),
            "edges": json.loads(row[7]),
            "layout": json.loads(row[8]),
            "created_at": row[9],
            "updated_at": row[10],
        }

    def _connect(self) -> duckdb.DuckDBPyConnection:
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        return duckdb.connect(str(self.db_path))
