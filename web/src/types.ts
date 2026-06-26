export type Confidence = "low" | "medium" | "high" | string;
export type Sign = "positive" | "negative" | string;

export interface GraphNode {
  id: string;
  name_zh: string;
  layout_position?: {
    x: number;
    y: number;
  } | null;
  category: string;
  sub_category: string | null;
  node_class: string;
  frequency: string | null;
  unit: string | null;
  observable: boolean;
  weight_or_share: string | null;
  source_hint: string | null;
  description: string | null;
  notes: string | null;
  confidence: Confidence;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  relation_class: string;
  relation_type: string | null;
  direction: string | null;
  frequency: string | null;
  extraction_basis: string | null;
  sign: Sign;
  channel: string | null;
  weight_raw: string | null;
  strength: number;
  lag_distribution: Record<string, number>;
  confidence: Confidence;
  validation_status: string;
  formula: string | null;
  note: string | null;
}

export interface GraphDetail {
  version: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface SimulationRequest {
  shock_node: string;
  shock_value: number;
  horizon: number;
}

export interface NodeResponse {
  node_id: string;
  values: number[];
}

export interface PropagationEvent {
  period_index: number;
  source: string;
  target: string;
  edge_id: string;
  contribution: number;
  path: string[];
}

export interface SimulationRun {
  run_id: string;
  graph_version: string;
  scenario_id: string;
  horizon: number;
  responses: Record<string, NodeResponse>;
  events: PropagationEvent[];
}

export interface Project {
  id: string;
  name: string;
  description: string | null;
  base_graph_version: string;
  current_draft_id: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface GraphDraftPayload {
  name: string;
  status?: string;
  source?: string;
  nodes: Array<Record<string, unknown>>;
  edges: Array<Record<string, unknown>>;
  layout?: Record<string, unknown>;
}

export interface GraphDraft extends GraphDraftPayload {
  id: string;
  project_id: string;
  version: number;
  status: string;
  source: string;
  created_at: string;
  updated_at: string;
}

export interface VisibleGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface ActiveIds {
  sourceNodeIds: Set<string>;
  targetNodeIds: Set<string>;
  edgeIds: Set<string>;
}
