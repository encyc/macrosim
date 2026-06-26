import type {
  GraphDetail,
  GraphDraft,
  GraphDraftPayload,
  Project,
  SimulationRequest,
  SimulationRun,
} from "./types";

const API_BASE_URL = import.meta.env.VITE_MACROSIM_API_URL ?? "http://127.0.0.1:8000";

export async function fetchGraphDetail(version: string): Promise<GraphDetail> {
  const response = await fetch(`${API_BASE_URL}/graphs/${version}/detail`);
  if (!response.ok) {
    throw new Error(`Failed to load graph detail: ${response.status}`);
  }
  return response.json();
}

export async function fetchGraphDraftDetail(
  projectId: string,
  draftId: string,
): Promise<GraphDetail> {
  const response = await fetch(`${API_BASE_URL}/projects/${projectId}/drafts/${draftId}/detail`);
  if (!response.ok) {
    throw new Error(`Failed to load graph draft detail: ${response.status}`);
  }
  return response.json();
}

export async function fetchProjects(): Promise<Project[]> {
  const response = await fetch(`${API_BASE_URL}/projects`);
  if (!response.ok) {
    throw new Error(`Failed to load projects: ${response.status}`);
  }
  const body = await response.json();
  return body.projects;
}

export async function createProject(request: {
  name: string;
  description?: string;
  base_graph_version?: string;
}): Promise<Project> {
  const response = await fetch(`${API_BASE_URL}/projects`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(request),
  });
  if (!response.ok) {
    throw new Error(`Failed to create project: ${response.status}`);
  }
  return response.json();
}

export async function saveGraphDraft(
  projectId: string,
  draft: GraphDraftPayload,
): Promise<GraphDraft> {
  const response = await fetch(`${API_BASE_URL}/projects/${projectId}/drafts`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(draft),
  });
  if (!response.ok) {
    throw new Error(`Failed to save graph draft: ${response.status}`);
  }
  return response.json();
}

export async function runSimulation(
  version: string,
  request: SimulationRequest,
): Promise<SimulationRun> {
  const response = await fetch(`${API_BASE_URL}/graphs/${version}/simulate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(request),
  });
  if (!response.ok) {
    throw new Error(`Failed to run simulation: ${response.status}`);
  }
  return response.json();
}

export async function runGraphDraftSimulation(
  projectId: string,
  draftId: string,
  request: SimulationRequest,
): Promise<SimulationRun> {
  const response = await fetch(`${API_BASE_URL}/projects/${projectId}/drafts/${draftId}/simulate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(request),
  });
  if (!response.ok) {
    throw new Error(`Failed to run graph draft simulation: ${response.status}`);
  }
  return response.json();
}
