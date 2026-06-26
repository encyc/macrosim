import { useCallback, useEffect, useMemo, useState } from "react";
import {
  createProject,
  fetchGraphDetail,
  fetchGraphDraftDetail,
  fetchProjects,
  runGraphDraftSimulation,
  runSimulation,
  saveGraphDraft,
} from "./api";
import ReteBuilder from "./ReteBuilder";
import ReteSimulationCanvas from "./ReteSimulationCanvas";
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
  const [simulationSource, setSimulationSource] = useState<"draft" | "reference">("reference");
  const [tick, setTick] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [deriving, setDeriving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const activeProject = projects.find((project) => project.id === activeProjectId) ?? null;

  const loadGraph = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const draftId = activeProject?.current_draft_id;
      const detail =
        activeProjectId && draftId
          ? await fetchGraphDraftDetail(activeProjectId, draftId)
          : await fetchGraphDetail(version);
      const initialNodeId = chooseInitialNodeId(detail);
      setGraph(detail);
      setSimulationSource(activeProjectId && draftId ? "draft" : "reference");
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
  }, [activeProject?.current_draft_id, activeProjectId, version]);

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

  const selectedNode = selection?.type === "node" ? graphNodeById(graph, selection.id) : null;
  const selectedEdge = selection?.type === "edge" ? graphEdgeById(graph, selection.id) : null;

  async function derive() {
    if (!graph || !selectedNodeId) {
      return;
    }
    setDeriving(true);
    setError(null);
    try {
      const draftId = activeProject?.current_draft_id;
      const request = {
        shock_node: selectedNodeId,
        shock_value: shockValue,
        horizon,
      };
      const result =
        activeProjectId && draftId
          ? await runGraphDraftSimulation(activeProjectId, draftId, request)
          : await runSimulation(version, request);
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
    setGraph(null);
    setRun(null);
    setTick(0);
    setPlaying(false);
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

      {error ? <div className="error-banner">{error}</div> : null}

      {mode === "rete" ? (
        <ReteBuilder projectId={activeProjectId} onSaveDraft={saveCurrentDraft} />
      ) : (
        <main className="simulation-workspace">
          <aside className="simulation-sidebar">
            <div className="panel-heading">
              <span className="eyebrow">Scenario</span>
              <h2>冲击仿真</h2>
              <p>从当前项目的参考图谱加载节点，设置冲击源和周期后播放传播路径。</p>
            </div>
            <div className="simulation-controls">
              <label>
                Version
                <input value={version} onChange={(event) => setVersion(event.target.value)} />
              </label>
              <label>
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
              <div className="simulation-control-grid">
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
              </div>
              <button type="button" onClick={loadGraph} disabled={loading}>
                {loading ? "Loading" : "Load graph"}
              </button>
              <button type="button" className="primary" onClick={derive} disabled={deriving || !graph}>
                {deriving ? "Deriving" : "Derive scenario"}
              </button>
              <div className="simulation-control-grid">
                <button type="button" onClick={() => setPlaying((current) => !current)} disabled={!run}>
                  {playing ? "Pause" : "Play"}
                </button>
                <button type="button" onClick={resetPlayback} disabled={!run}>
                  Reset
                </button>
              </div>
            </div>
            <div className="metric-grid">
              <div>
                <strong>{graph?.nodes.length ?? 0}</strong>
                <span>节点</span>
              </div>
              <div>
                <strong>{run?.events.length ?? 0}</strong>
                <span>事件</span>
              </div>
            </div>
            <div className="composer-note">
              <strong>Playback</strong>
              <p>Tick {tick} / {maxTick}，活跃边和目标节点会随传播事件高亮。</p>
            </div>
          </aside>

          <main className="simulation-stage">
            <div className="stage-toolbar">
              <div>
                <span className="eyebrow">Simulation canvas</span>
                <h2>传播路径验证</h2>
              </div>
              <div className="stage-actions" aria-label="Simulation status">
                <span>{simulationSource === "draft" ? "Project draft" : "Reference graph"}</span>
                <span>{visibleGraph.nodes.length} visible nodes</span>
                <span>{visibleGraph.edges.length} visible relations</span>
                <span>Tick {tick} / {maxTick}</span>
              </div>
            </div>
            <section className="canvas-panel simulation-canvas-panel">
              <div className="lane-legend">
                {MACRO_LANES.map((lane) => (
                  <span key={lane.id}>{lane.label}</span>
                ))}
              </div>
              <ReteSimulationCanvas
                nodes={visibleGraph.nodes}
                edges={visibleGraph.edges}
                positions={nodePositions}
                activeIds={activeIds}
                selectedNodeId={selectedNodeId}
                run={run}
                tick={tick}
                onSelectNode={(nodeId) => setSelection({ type: "node", id: nodeId })}
              />
            </section>
            <Timeline
              horizon={maxTick + 1}
              tick={tick}
              eventsByTick={eventsByTick}
              onJump={(nextTick) => {
                setTick(nextTick);
                setPlaying(false);
              }}
            />
          </main>

          <aside className="detail-panel simulation-inspector">
            <DetailPanel
              node={selectedNode}
              edge={selectedEdge}
              tick={tick}
              run={run}
              activeEvents={activeEvents}
            />
          </aside>
        </main>
      )}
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
        <h2>关系详情</h2>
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
        <h2>节点详情</h2>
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
