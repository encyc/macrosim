from __future__ import annotations

from macrosim.domain.graph import MacroGraph
from macrosim.domain.scenario import Scenario
from macrosim.domain.simulation import SimulationRun


def render_markdown_report(graph: MacroGraph, scenario: Scenario, result: SimulationRun) -> str:
    """Render a readable Markdown report for a completed simulation run."""
    totals = []
    for node_id, response in result.responses.items():
        total = sum(response.values)
        if abs(total) > 1e-12:
            node = graph.nodes.get(node_id)
            name = node.name_zh if node else node_id
            totals.append((abs(total), name, node_id, total))
    totals.sort(reverse=True)

    lines = [
        f"# {scenario.name_zh}",
        "",
        f"- Scenario ID: `{scenario.scenario_id}`",
        f"- Graph version: `{result.graph_version}`",
        f"- Horizon: `{result.horizon}`",
        f"- Propagation events: `{len(result.events)}`",
        "",
        "## Top Responses",
        "",
        "| Name | Node | Total response |",
        "|---|---:|---:|",
    ]
    for _, name, node_id, total in totals[:10]:
        lines.append(f"| {name} | {node_id} | {total:.4f} |")

    lines.extend(["", "## Propagation Events", "", "| Period | Source | Target | Contribution |", "|---:|---|---|---:|"])
    for event in result.events[:50]:
        lines.append(
            f"| {event.period_index} | {event.source} | {event.target} | {event.contribution:.4f} |"
        )
    return "\n".join(lines) + "\n"
