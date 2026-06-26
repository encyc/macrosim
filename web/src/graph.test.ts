import { describe, expect, test } from "vitest";
import {
  activeIdsForTick,
  buildVisibleGraph,
  chooseInitialNodeId,
  groupEventsByTick,
  layoutVisibleNodes,
  macroLaneForNode,
  responseValueAtTick,
} from "./graph";
import type { GraphDetail, SimulationRun } from "./types";

const graph: GraphDetail = {
  version: "mini_v1",
  nodes: [
    node("household_income", "居民收入", "household"),
    node("household_consumption", "居民消费", "household"),
    node("enterprise_revenue", "企业收入", "enterprise"),
    node("central_bank", "央行", "policy"),
  ],
  edges: [
    edge("E1", "household_income", "household_consumption", "positive"),
    edge("E2", "household_consumption", "enterprise_revenue", "positive"),
    edge("E3", "central_bank", "household_income", "positive"),
  ],
};

const run: SimulationRun = {
  run_id: "sim_test",
  graph_version: "mini_v1",
  scenario_id: "scenario_test",
  horizon: 4,
  responses: {
    household_income: { node_id: "household_income", values: [10, 0, 0, 0] },
    household_consumption: {
      node_id: "household_consumption",
      values: [3.5, 3.5, 0, 0],
    },
    enterprise_revenue: {
      node_id: "enterprise_revenue",
      values: [0, 3.5, 3.5, 0],
    },
  },
  events: [
    {
      period_index: 0,
      source: "household_income",
      target: "household_consumption",
      edge_id: "E1",
      contribution: 3.5,
      path: ["household_income", "household_consumption"],
    },
    {
      period_index: 1,
      source: "household_consumption",
      target: "enterprise_revenue",
      edge_id: "E2",
      contribution: 3.5,
      path: ["household_income", "household_consumption", "enterprise_revenue"],
    },
  ],
};

describe("graph helpers", () => {
  test("chooseInitialNodeId prefers central_bank", () => {
    expect(chooseInitialNodeId(graph)).toBe("central_bank");
  });

  test("buildVisibleGraph returns selected node plus one-hop neighbors before simulation", () => {
    const visible = buildVisibleGraph(graph, "household_consumption");

    expect(visible.nodes.map((item) => item.id).sort()).toEqual([
      "enterprise_revenue",
      "household_consumption",
      "household_income",
    ]);
    expect(visible.edges.map((item) => item.id).sort()).toEqual(["E1", "E2"]);
  });

  test("buildVisibleGraph includes propagation event nodes and edges after simulation", () => {
    const visible = buildVisibleGraph(graph, "central_bank", run);

    expect(visible.nodes.map((item) => item.id).sort()).toEqual([
      "central_bank",
      "enterprise_revenue",
      "household_consumption",
      "household_income",
    ]);
    expect(visible.edges.map((item) => item.id).sort()).toEqual(["E1", "E2", "E3"]);
  });

  test("groupEventsByTick groups events by period", () => {
    const grouped = groupEventsByTick(run.events);

    expect(grouped.get(0)?.map((event) => event.edge_id)).toEqual(["E1"]);
    expect(grouped.get(1)?.map((event) => event.edge_id)).toEqual(["E2"]);
  });

  test("activeIdsForTick returns active source ids target ids and edge ids", () => {
    const active = activeIdsForTick(run.events, 1);

    expect([...active.sourceNodeIds]).toEqual(["household_consumption"]);
    expect([...active.targetNodeIds]).toEqual(["enterprise_revenue"]);
    expect([...active.edgeIds]).toEqual(["E2"]);
  });

  test("responseValueAtTick sums response values through current tick", () => {
    expect(responseValueAtTick(run, "household_consumption", 0)).toBe(3.5);
    expect(responseValueAtTick(run, "household_consumption", 1)).toBe(7);
    expect(responseValueAtTick(run, "missing", 1)).toBe(0);
  });

  test("macroLaneForNode maps economic categories into transmission lanes", () => {
    expect(macroLaneForNode(node("central_bank", "央行", "policy")).id).toBe("policy");
    expect(macroLaneForNode(node("m2", "M2", "monetary")).id).toBe("policy");
    expect(macroLaneForNode(node("social_financing", "社融", "credit")).id).toBe("credit");
    expect(macroLaneForNode(node("consumption", "消费", "consumption")).id).toBe("demand");
    expect(macroLaneForNode(node("ppi", "PPI", "price")).id).toBe("prices");
    expect(macroLaneForNode(node("gdp", "GDP", "macro")).id).toBe("outcome");
  });

  test("layoutVisibleNodes places related departments in stable vertical lanes", () => {
    const positions = layoutVisibleNodes(graph.nodes);

    expect(positions.get("central_bank")?.x).toBeLessThan(
      positions.get("household_income")?.x ?? 0,
    );
    expect(positions.get("household_income")?.x).toBeLessThan(
      positions.get("enterprise_revenue")?.x ?? 0,
    );
    expect(positions.get("household_income")?.x).toBe(
      positions.get("household_consumption")?.x,
    );
    expect(positions.get("household_income")?.y).not.toBe(
      positions.get("household_consumption")?.y,
    );
  });
});

function node(id: string, name_zh: string, category: string) {
  return {
    id,
    name_zh,
    category,
    sub_category: null,
    node_class: "flow",
    frequency: "quarterly",
    unit: "CNY",
    observable: true,
    weight_or_share: null,
    source_hint: null,
    description: null,
    notes: null,
    confidence: "high",
  };
}

function edge(id: string, source: string, target: string, sign: string) {
  return {
    id,
    source,
    target,
    relation_class: "behavioral",
    relation_type: "consumption",
    direction: "source_to_target",
    frequency: null,
    extraction_basis: "manual",
    sign,
    channel: null,
    weight_raw: null,
    strength: 1,
    lag_distribution: { "0Q": 1 },
    confidence: "high",
    validation_status: "untested",
    formula: null,
    note: null,
  };
}
