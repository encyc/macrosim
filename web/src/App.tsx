import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Background,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  type Edge,
  type Node,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { createProject, fetchGraphDetail, fetchProjects, runSimulation, saveGraphDraft } from "./api";
import ReteBuilder from "./ReteBuilder";
import {
  activeIdsForTick,
  buildVisibleGraph,
  chooseInitialNodeId,
  graphEdgeById,
  graphNodeById,
  groupEventsByTick,
  layoutVisibleNodes,
  MACRO_LANES,
  responseValueAtTick,
} from "./graph";
import type {
  GraphDetail,
  GraphDraftPayload,
  GraphEdge,
  GraphNode,
  Project,
  PropagationEvent,
  SimulationRun,
} from "./types";

type Selection =
  | { type: "node"; id: string }
  | { type: "edge"; id: string }
  | null;

const DEFAULT_VERSION = "reference_v1";
let projectBootstrapPromise: Promise<{ projects: Project[]; status: string }> | null = null;

async function bootstrapProjects(): Promise<{ projects: Project[]; status: string }> {
  if (!projectBootstrapPromise) {
    projectBootstrapPromise = (async () => {
      const loaded = await fetchProjects();
      if (loaded.length > 0) {
        return { projects: loaded, status: "Project loaded" };
      }
      const created = await createProject({
        name: "宏观经济图谱项目",
        description: "用于保存 Rete 编排图、仿真运行和结果报告的默认工作区。",
        base_graph_version: DEFAULT_VERSION,
      });
      return { projects: [created], status: "Default project created" };
    })();
  }
  return projectBootstrapPromise;
}

export default function App() {
  const [mode, setMode] = useState<"rete" | "viewer">("rete");
  const [version, setVersion] = useState(DEFAULT_VERSION);
  const [graph, setGraph] = useState<GraphDetail | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState("");
  const [selection, setSelection] = useState<Selection>(null);
  const [shockValue, setShockValue] = useState(1);
  const [horizon, setHorizon] = useState(8);
  const [run, setRun] = useState<SimulationRun | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeProjectId, setActiveProjectId] = useState("");
  const [projectStatus, setProjectStatus] = useState("Project API not connected");
  const [tick, setTick] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [deriving, setDeriving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadGraph = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const detail = await fetchGraphDetail(version);
      const initialNodeId = chooseInitialNodeId(detail);
      setGraph(detail);
      setSelectedNodeId(initialNodeId);
      setSelection({ type: "node", id: initialNodeId });
      setRun(null);
      setTick(0);
      setPlaying(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setLoading(false);
    }
  }, [version]);

  useEffect(() => {
    async function loadProjects() {
      try {
        const bootstrapped = await bootstrapProjects();
        setProjects(bootstrapped.projects);
        setActiveProjectId(bootstrapped.projects[0]?.id ?? "");
        setProjectStatus(bootstrapped.status);
      } catch (caught) {
        projectBootstrapPromise = null;
        setProjectStatus(caught instanceof Error ? caught.message : String(caught));
      }
    }

    void loadProjects();
  }, []);

  useEffect(() => {
    if (mode === "viewer") {
      void loadGraph();
      return;
    }
    setError(null);
  }, [loadGraph, mode]);

  const maxTick = run ? Math.max(0, run.horizon - 1) : Math.max(0, horizon - 1);
  const activeIds = useMemo(
    () => activeIdsForTick(run?.events ?? [], tick),
    [run, tick],
  );
  const eventsByTick = useMemo(
    () => groupEventsByTick(run?.events ?? []),
    [run],
  );
  const activeEvents = eventsByTick.get(tick) ?? [];
  const visibleGraph = useMemo(
    () => (graph ? buildVisibleGraph(graph, selectedNodeId, run) : { nodes: [], edges: [] }),
    [graph, selectedNodeId, run],
  );
  const nodePositions = useMemo(
    () => layoutVisibleNodes(visibleGraph.nodes),
    [visibleGraph.nodes],
  );

  useEffect(() => {
    if (!playing) {
      return undefined;
    }
    const interval = window.setInterval(() => {
      setTick((current) => {
        if (current >= maxTick) {
          setPlaying(false);
          return current;
        }
        return current + 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [playing, maxTick]);

  const reactFlowNodes: Node[] = useMemo(
    () =>
      visibleGraph.nodes.map((node, index) => ({
        id: node.id,
        position: nodePositions.get(node.id) ?? { x: 0, y: index * 130 },
        data: {
          label: (
            <NodeCard
              node={node}
              isShock={node.id === selectedNodeId}
              isActiveSource={activeIds.sourceNodeIds.has(node.id)}
              isActiveTarget={activeIds.targetNodeIds.has(node.id)}
              response={responseValueAtTick(run, node.id, tick)}
            />
          ),
        },
        className: nodeClassName(node, selectedNodeId, activeIds),
      })),
    [activeIds, nodePositions, run, selectedNodeId, tick, visibleGraph.nodes],
  );

  const reactFlowEdges: Edge[] = useMemo(
    () =>
      visibleGraph.edges.map((edge) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        label: `${edge.id} ${edge.sign}`,
        animated: activeIds.edgeIds.has(edge.id),
        markerEnd: { type: MarkerType.ArrowClosed },
        className: edgeClassName(edge, activeIds),
      })),
    [activeIds, visibleGraph.edges],
  );

  const selectedNode = selection?.type === "node" ? graphNodeById(graph, selection.id) : null;
  const selectedEdge = selection?.type === "edge" ? graphEdgeById(graph, selection.id) : null;
  const activeProject = projects.find((project) => project.id === activeProjectId) ?? null;

  async function derive() {
    if (!graph || !selectedNodeId) {
      return;
    }
    setDeriving(true);
    setError(null);
    try {
      const result = await runSimulation(version, {
        shock_node: selectedNodeId,
        shock_value: shockValue,
        horizon,
      });
      setRun(result);
      setTick(0);
      setPlaying(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setDeriving(false);
    }
  }

  function resetPlayback() {
    setTick(0);
    setPlaying(false);
  }

  async function saveCurrentDraft(draft: GraphDraftPayload) {
    if (!activeProjectId) {
      throw new Error("No active project");
    }
    const saved = await saveGraphDraft(activeProjectId, draft);
    setProjectStatus(`Draft v${saved.version} saved`);
    setProjects((current) =>
      current.map((project) =>
        project.id === activeProjectId
          ? { ...project, current_draft_id: saved.id, updated_at: saved.updated_at }
          : project,
      ),
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-block">
          <span className="eyebrow">MacroSim Studio</span>
          <h1>宏观传导建模工作台</h1>
          <p>用节点、条件和冲击路径编排宏观模型，再切换到仿真视图验证传播链路。</p>
        </div>
        <nav className="mode-switch" aria-label="Workbench mode">
          <button
            type="button"
            className={mode === "rete" ? "active" : ""}
            onClick={() => setMode("rete")}
          >
            编排
          </button>
          <button
            type="button"
            className={mode === "viewer" ? "active" : ""}
            onClick={() => setMode("viewer")}
          >
            仿真
          </button>
        </nav>
        {mode === "viewer" ? (
          <div className="status-strip" aria-label="Graph status">
            <span>{activeProject?.name ?? projectStatus}</span>
            <span>{graph?.nodes.length ?? 0} nodes</span>
            <span>{graph?.edges.length ?? 0} edges</span>
            <span>Tick {tick} / {maxTick}</span>
          </div>
        ) : (
          <div className="status-strip" aria-label="Builder status">
            <span>{activeProject?.name ?? projectStatus}</span>
            <span>Rete canvas</span>
            <span>Local model</span>
          </div>
        )}
      </header>

      {mode === "viewer" ? (
        <section className="viewer-command-bar" aria-label="Simulation controls">
          <label>
            Version
            <input value={version} onChange={(event) => setVersion(event.target.value)} />
          </label>
          <label className="wide-control">
            Shock node
            <select
              value={selectedNodeId}
              onChange={(event) => {
                setSelectedNodeId(event.target.value);
                setSelection({ type: "node", id: event.target.value });
                setRun(null);
                setTick(0);
                setPlaying(false);
              }}
            >
              {graph?.nodes.map((node) => (
                <option key={node.id} value={node.id}>
                  {node.name_zh || node.id} ({node.id})
                </option>
              ))}
            </select>
          </label>
          <label>
            Shock
            <input
              type="number"
              value={shockValue}
              onChange={(event) => setShockValue(Number(event.target.value))}
            />
          </label>
          <label>
            Horizon
            <input
              type="number"
              min={1}
              max={40}
              value={horizon}
              onChange={(event) => setHorizon(Number(event.target.value))}
            />
          </label>
          <div className="command-actions">
            <button type="button" onClick={loadGraph} disabled={loading}>
              {loading ? "Loading" : "Load"}
            </button>
            <button type="button" className="primary" onClick={derive} disabled={deriving || !graph}>
              {deriving ? "Deriving" : "Derive"}
            </button>
            <button type="button" onClick={() => setPlaying((current) => !current)} disabled={!run}>
              {playing ? "Pause" : "Play"}
            </button>
            <button type="button" onClick={resetPlayback} disabled={!run}>
              Reset
            </button>
          </div>
        </section>
      ) : null}

      {error ? <div className="error-banner">{error}</div> : null}

      {mode === "rete" ? (
        <ReteBuilder projectId={activeProjectId} onSaveDraft={saveCurrentDraft} />
      ) : (
      <>
        <main className="workspace">
        <section className="canvas-panel">
          <div className="lane-legend">
            {MACRO_LANES.map((lane) => (
              <span key={lane.id}>{lane.label}</span>
            ))}
          </div>
          <ReactFlow
            nodes={reactFlowNodes}
            edges={reactFlowEdges}
            fitView
            onNodeClick={(_, node) => setSelection({ type: "node", id: node.id })}
            onEdgeClick={(_, edge) => setSelection({ type: "edge", id: edge.id })}
          >
            <Background />
            <Controls />
            <MiniMap pannable zoomable />
          </ReactFlow>
        </section>

        <aside className="detail-panel">
          <DetailPanel
            node={selectedNode}
            edge={selectedEdge}
            tick={tick}
            run={run}
            activeEvents={activeEvents}
          />
        </aside>
        </main>

        <Timeline
          horizon={maxTick + 1}
          tick={tick}
          eventsByTick={eventsByTick}
          onJump={(nextTick) => {
            setTick(nextTick);
            setPlaying(false);
          }}
        />
      </>
      )}
    </div>
  );
}

function NodeCard({
  node,
  isShock,
  isActiveSource,
  isActiveTarget,
  response,
}: {
  node: GraphNode;
  isShock: boolean;
  isActiveSource: boolean;
  isActiveTarget: boolean;
  response: number;
}) {
  return (
    <div className="node-card-content">
      <div className="node-title">{node.name_zh || node.id}</div>
      <div className="node-meta">{node.category}</div>
      <div className="node-badges">
        <span>{node.confidence}</span>
        {isShock ? <strong>shock</strong> : null}
        {isActiveSource ? <strong>source</strong> : null}
        {isActiveTarget ? <strong>target</strong> : null}
      </div>
      {response !== 0 ? <div className="response-value">{response.toFixed(2)}</div> : null}
    </div>
  );
}

function DetailPanel({
  node,
  edge,
  tick,
  run,
  activeEvents,
}: {
  node: GraphNode | null;
  edge: GraphEdge | null;
  tick: number;
  run: SimulationRun | null;
  activeEvents: PropagationEvent[];
}) {
  if (edge) {
    return (
      <>
        <h2>Edge detail</h2>
        <DetailRows
          rows={[
            ["ID", edge.id],
            ["Source", edge.source],
            ["Target", edge.target],
            ["Relation", edge.relation_type ?? edge.relation_class],
            ["Sign", edge.sign],
            ["Channel", edge.channel],
            ["Strength", edge.strength],
            ["Lag", lagText(edge.lag_distribution)],
            ["Confidence", edge.confidence],
            ["Formula", edge.formula],
            ["Validation", edge.validation_status],
            ["Basis", edge.extraction_basis],
            ["Note", edge.note],
          ]}
        />
        <ActiveEvents tick={tick} events={activeEvents} />
      </>
    );
  }

  if (node) {
    return (
      <>
        <h2>Node detail</h2>
        <DetailRows
          rows={[
            ["ID", node.id],
            ["Name", node.name_zh],
            ["Category", node.category],
            ["Subcategory", node.sub_category],
            ["Class", node.node_class],
            ["Frequency", node.frequency],
            ["Unit", node.unit],
            ["Observable", node.observable ? "yes" : "no"],
            ["Confidence", node.confidence],
            ["Response", run ? responseValueAtTick(run, node.id, tick).toFixed(4) : "0"],
            ["Description", node.description],
            ["Notes", node.notes],
          ]}
        />
        <ActiveEvents tick={tick} events={activeEvents} />
      </>
    );
  }

  return (
    <>
      <h2>Detail</h2>
      <p className="empty-state">Select a node or edge to inspect attributes.</p>
      <ActiveEvents tick={tick} events={activeEvents} />
    </>
  );
}

function DetailRows({ rows }: { rows: Array<[string, unknown]> }) {
  return (
    <dl className="detail-rows">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{formatValue(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

function ActiveEvents({ tick, events }: { tick: number; events: PropagationEvent[] }) {
  return (
    <section className="active-events">
      <h3>Active events at tick {tick}</h3>
      {events.length === 0 ? (
        <p className="empty-state">No propagation events at this tick.</p>
      ) : (
        events.slice(0, 8).map((event) => (
          <div className="event-row" key={`${event.edge_id}-${event.period_index}-${event.path.join("-")}`}>
            <strong>{event.edge_id}</strong>
            <span>
              {event.source} → {event.target}
            </span>
            <em>{event.contribution.toFixed(4)}</em>
            <small>{event.path.join(" → ")}</small>
          </div>
        ))
      )}
    </section>
  );
}

function Timeline({
  horizon,
  tick,
  eventsByTick,
  onJump,
}: {
  horizon: number;
  tick: number;
  eventsByTick: Map<number, PropagationEvent[]>;
  onJump: (tick: number) => void;
}) {
  return (
    <footer className="timeline">
      {Array.from({ length: horizon }, (_, index) => {
        const eventCount = eventsByTick.get(index)?.length ?? 0;
        return (
          <button
            type="button"
            key={index}
            className={index === tick ? "active" : ""}
            onClick={() => onJump(index)}
          >
            <span>{index}</span>
            <small>{eventCount} events</small>
          </button>
        );
      })}
    </footer>
  );
}

function nodeClassName(node: GraphNode, shockNodeId: string, activeIds: ReturnType<typeof activeIdsForTick>) {
  const classes = ["graph-node", `confidence-${node.confidence}`];
  if (node.id === shockNodeId) classes.push("shock-node");
  if (activeIds.sourceNodeIds.has(node.id)) classes.push("active-source");
  if (activeIds.targetNodeIds.has(node.id)) classes.push("active-target");
  return classes.join(" ");
}

function edgeClassName(edge: GraphEdge, activeIds: ReturnType<typeof activeIdsForTick>) {
  const classes = ["graph-edge", `sign-${edge.sign}`, `confidence-${edge.confidence}`];
  if (activeIds.edgeIds.has(edge.id)) classes.push("active-edge");
  return classes.join(" ");
}

function formatValue(value: unknown) {
  if (value === null || value === undefined || value === "") {
    return "—";
  }
  if (typeof value === "number") {
    return Number.isInteger(value) ? value : value.toFixed(4);
  }
  return String(value);
}

function lagText(lag: Record<string, number>) {
  return Object.entries(lag)
    .map(([key, value]) => `${key}:${value}`)
    .join(", ");
}
