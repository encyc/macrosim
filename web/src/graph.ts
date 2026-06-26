import type {
  ActiveIds,
  GraphDetail,
  GraphEdge,
  GraphNode,
  PropagationEvent,
  SimulationRun,
  VisibleGraph,
} from "./types";

export function chooseInitialNodeId(graph: GraphDetail): string {
  if (graph.nodes.some((node) => node.id === "central_bank")) {
    return "central_bank";
  }
  return graph.nodes[0]?.id ?? "";
}

export function buildVisibleGraph(
  graph: GraphDetail,
  selectedNodeId: string,
  run?: SimulationRun | null,
): VisibleGraph {
  const nodeIds = new Set<string>();
  const edgeIds = new Set<string>();

  if (selectedNodeId) {
    nodeIds.add(selectedNodeId);
  }

  for (const edge of graph.edges) {
    if (edge.source === selectedNodeId || edge.target === selectedNodeId) {
      edgeIds.add(edge.id);
      nodeIds.add(edge.source);
      nodeIds.add(edge.target);
    }
  }

  if (run) {
    for (const event of run.events) {
      edgeIds.add(event.edge_id);
      nodeIds.add(event.source);
      nodeIds.add(event.target);
      for (const pathNodeId of event.path) {
        nodeIds.add(pathNodeId);
      }
    }
  }

  const nodes = graph.nodes.filter((node) => nodeIds.has(node.id));
  const edges = graph.edges.filter(
    (edge) =>
      edgeIds.has(edge.id) && nodeIds.has(edge.source) && nodeIds.has(edge.target),
  );

  return { nodes, edges };
}

export function groupEventsByTick(
  events: PropagationEvent[],
): Map<number, PropagationEvent[]> {
  const grouped = new Map<number, PropagationEvent[]>();
  for (const event of events) {
    const current = grouped.get(event.period_index) ?? [];
    current.push(event);
    grouped.set(event.period_index, current);
  }
  return grouped;
}

export function activeIdsForTick(
  events: PropagationEvent[],
  tick: number,
): ActiveIds {
  const sourceNodeIds = new Set<string>();
  const targetNodeIds = new Set<string>();
  const edgeIds = new Set<string>();

  for (const event of events) {
    if (event.period_index !== tick) {
      continue;
    }
    sourceNodeIds.add(event.source);
    targetNodeIds.add(event.target);
    edgeIds.add(event.edge_id);
  }

  return { sourceNodeIds, targetNodeIds, edgeIds };
}

export function responseValueAtTick(
  run: SimulationRun | null,
  nodeId: string,
  tick: number,
): number {
  if (!run) {
    return 0;
  }
  const response = run.responses[nodeId];
  if (!response) {
    return 0;
  }
  return response.values
    .slice(0, Math.max(0, tick) + 1)
    .reduce((total, value) => total + value, 0);
}

export function graphNodeById(graph: GraphDetail | null, nodeId: string): GraphNode | null {
  return graph?.nodes.find((node) => node.id === nodeId) ?? null;
}

export function graphEdgeById(graph: GraphDetail | null, edgeId: string): GraphEdge | null {
  return graph?.edges.find((edge) => edge.id === edgeId) ?? null;
}
