import type {
  ActiveIds,
  GraphDetail,
  GraphEdge,
  GraphNode,
  PropagationEvent,
  SimulationRun,
  VisibleGraph,
} from "./types";

export interface MacroLane {
  id: string;
  label: string;
  x: number;
}

export interface GraphPosition {
  x: number;
  y: number;
}

export const MACRO_LANES: MacroLane[] = [
  { id: "policy", label: "Policy & Liquidity", x: 0 },
  { id: "credit", label: "Credit & Fiscal", x: 340 },
  { id: "demand", label: "Demand & Markets", x: 680 },
  { id: "production", label: "Production", x: 1020 },
  { id: "prices", label: "Prices & Trade", x: 1360 },
  { id: "outcome", label: "Macro Outcomes", x: 1700 },
];

const CATEGORY_TO_LANE: Record<string, string> = {
  institution: "policy",
  policy: "policy",
  monetary: "policy",
  credit: "credit",
  fiscal: "credit",
  consumption: "demand",
  household: "demand",
  investment: "demand",
  market: "demand",
  industry: "production",
  industry_chain: "production",
  enterprise: "production",
  production: "production",
  service: "production",
  electricity: "production",
  commodity: "prices",
  price: "prices",
  trade: "prices",
  macro: "outcome",
  meta: "outcome",
  relation_marker: "outcome",
};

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

export function macroLaneForNode(node: GraphNode): MacroLane {
  const laneId = CATEGORY_TO_LANE[node.category] ?? "outcome";
  return MACRO_LANES.find((lane) => lane.id === laneId) ?? MACRO_LANES[MACRO_LANES.length - 1];
}

export function layoutVisibleNodes(nodes: GraphNode[]): Map<string, GraphPosition> {
  const positions = new Map<string, GraphPosition>();
  const laneGroups = new Map<string, GraphNode[]>();

  for (const node of nodes) {
    if (node.layout_position) {
      positions.set(node.id, {
        x: node.layout_position.x,
        y: node.layout_position.y,
      });
      continue;
    }
    const lane = macroLaneForNode(node);
    const group = laneGroups.get(lane.id) ?? [];
    group.push(node);
    laneGroups.set(lane.id, group);
  }

  for (const lane of MACRO_LANES) {
    const group = (laneGroups.get(lane.id) ?? []).sort(compareNodesForLayout);
    const laneHeight = Math.max(1, group.length - 1) * 130;
    const startY = -laneHeight / 2;
    group.forEach((node, index) => {
      positions.set(node.id, {
        x: lane.x,
        y: startY + index * 130,
      });
    });
  }

  return positions;
}

function compareNodesForLayout(left: GraphNode, right: GraphNode): number {
  const priorityDelta = nodePriority(left) - nodePriority(right);
  if (priorityDelta !== 0) {
    return priorityDelta;
  }
  return left.id.localeCompare(right.id);
}

function nodePriority(node: GraphNode): number {
  const id = node.id;
  const priorities = [
    "central_bank",
    "liquidity",
    "banking_system",
    "social_financing",
    "m2",
    "government_debt",
    "total_debt_scale",
    "investment",
    "consumption",
    "real_estate_market",
    "production",
    "ppi",
    "cpi",
    "expenditure_gdp",
    "stable_growth",
    "macro_leverage",
  ];
  const index = priorities.indexOf(id);
  return index === -1 ? 100 : index;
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
