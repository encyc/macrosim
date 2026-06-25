from __future__ import annotations

from collections import deque
from uuid import uuid4

import networkx as nx

from macrosim.domain.enums import Confidence, Sign
from macrosim.domain.graph import Edge, MacroGraph
from macrosim.domain.scenario import Scenario
from macrosim.domain.simulation import NodeResponse, PropagationEvent, SimulationRun


def _lag_to_index(lag_key: str) -> int:
    return int(lag_key.replace("Q", "").replace("M", ""))


class PropagationEngine:
    """Discrete-time shock propagation over a directed macro graph.

    A shock is a delta applied to a node at a given period. The delta propagates
    along each outgoing edge, scaled by edge strength, sign, and a lag distribution,
    producing contribution events and per-node response series over the horizon.
    """

    def __init__(self, graph: MacroGraph, include_low_confidence: bool = False) -> None:
        self.graph = graph
        self.include_low_confidence = include_low_confidence
        self.nx_graph = self._build_graph()

    def _build_graph(self) -> nx.DiGraph:
        nx_graph = nx.DiGraph()
        for node_id in self.graph.nodes:
            nx_graph.add_node(node_id)
        for edge in self.graph.edges:
            if edge.confidence == Confidence.LOW and not self.include_low_confidence:
                continue
            nx_graph.add_edge(edge.source, edge.target, edge=edge)
        return nx_graph

    def run(self, scenario: Scenario) -> SimulationRun:
        responses = {
            node_id: [0.0 for _ in range(scenario.horizon)]
            for node_id in self.graph.nodes
        }
        events: list[PropagationEvent] = []
        queue: deque[tuple[int, str, float, list[str]]] = deque()

        for shock in scenario.shocks:
            if shock.node_id not in self.graph.nodes:
                continue
            for period_key, value in shock.path.items():
                period_index = _lag_to_index(period_key)
                if period_index < scenario.horizon:
                    responses[shock.node_id][period_index] += value
                    queue.append((period_index, shock.node_id, value, [shock.node_id]))

        while queue:
            period_index, source, source_delta, path = queue.popleft()
            if period_index >= scenario.horizon:
                continue
            for _, target, data in self.nx_graph.out_edges(source, data=True):
                edge: Edge = data["edge"]
                sign_multiplier = -1.0 if edge.sign == Sign.NEGATIVE else 1.0
                for lag_key, lag_weight in edge.lag_distribution.items():
                    target_period = period_index + _lag_to_index(lag_key)
                    if target_period >= scenario.horizon:
                        continue
                    contribution = source_delta * edge.strength * lag_weight * sign_multiplier
                    if contribution == 0:
                        continue
                    responses[target][target_period] += contribution
                    next_path = [*path, target]
                    events.append(
                        PropagationEvent(
                            period_index=target_period,
                            source=source,
                            target=target,
                            edge_id=edge.edge_id,
                            contribution=contribution,
                            path=next_path,
                        )
                    )
                    if target not in path:
                        queue.append((target_period, target, contribution, next_path))

        return SimulationRun(
            run_id=f"sim_{uuid4().hex[:12]}",
            graph_version=self.graph.version,
            scenario_id=scenario.scenario_id,
            horizon=scenario.horizon,
            responses={
                node_id: NodeResponse(node_id=node_id, values=values)
                for node_id, values in responses.items()
            },
            events=events,
        )
