import type { GraphDetail, SimulationRequest, SimulationRun } from "./types";

const API_BASE_URL = import.meta.env.VITE_MACROSIM_API_URL ?? "http://127.0.0.1:8000";

export async function fetchGraphDetail(version: string): Promise<GraphDetail> {
  const response = await fetch(`${API_BASE_URL}/graphs/${version}/detail`);
  if (!response.ok) {
    throw new Error(`Failed to load graph detail: ${response.status}`);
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
