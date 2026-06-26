import { useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { ClassicPreset, NodeEditor } from "rete";
import type { GetSchemes } from "rete";
import { AreaExtensions, AreaPlugin } from "rete-area-plugin";
import { ConnectionPlugin, Presets as ConnectionPresets } from "rete-connection-plugin";
import { ReactPlugin, Presets as ReactPresets } from "rete-react-plugin";
import type { ActiveIds, GraphEdge, GraphNode, SimulationRun } from "./types";
import { responseValueAtTick, type GraphPosition } from "./graph";

const socket = new ClassicPreset.Socket("macro-flow");

type Schemes = GetSchemes<
  ClassicPreset.Node,
  ClassicPreset.Connection<ClassicPreset.Node, ClassicPreset.Node>
>;

type AreaExtra = ReactPresets.classic.ReactArea2D<Schemes>;

type SimulationNode = ClassicPreset.Node & {
  macroType?: string;
  category?: string;
  confidence?: string;
  response?: number;
  activeRole?: "shock" | "source" | "target" | "idle";
};

export default function ReteSimulationCanvas({
  nodes,
  edges,
  positions,
  activeIds,
  selectedNodeId,
  run,
  tick,
  onSelectNode,
}: {
  nodes: GraphNode[];
  edges: GraphEdge[];
  positions: Map<string, GraphPosition>;
  activeIds: ActiveIds;
  selectedNodeId: string;
  run: SimulationRun | null;
  tick: number;
  onSelectNode: (nodeId: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let destroyed = false;
    let area: AreaPlugin<Schemes, AreaExtra> | null = null;

    async function setup() {
      if (!containerRef.current) return;

      const editor = new NodeEditor<Schemes>();
      area = new AreaPlugin<Schemes, AreaExtra>(containerRef.current);
      const connection = new ConnectionPlugin<Schemes, AreaExtra>();
      const render = new ReactPlugin<Schemes, AreaExtra>({ createRoot });

      render.addPreset(
        ReactPresets.classic.setup({
          customize: {
            node: () => (props) => (
              <SimulationReteNode {...props} onSelectNode={onSelectNode} />
            ),
          },
        }),
      );
      connection.addPreset(ConnectionPresets.classic.setup());

      editor.use(area);
      area.use(connection);
      area.use(render);
      AreaExtensions.simpleNodesOrder(area);

      const createdNodes = new Map<string, SimulationNode>();
      for (const graphNode of nodes) {
        const node = createSimulationNode(
          graphNode,
          selectedNodeId,
          activeIds,
          responseValueAtTick(run, graphNode.id, tick),
        );
        createdNodes.set(graphNode.id, node);
        await editor.addNode(node);
        await area.translate(node.id, positions.get(graphNode.id) ?? { x: 0, y: 0 });
      }

      for (const graphEdge of edges) {
        const source = createdNodes.get(graphEdge.source);
        const target = createdNodes.get(graphEdge.target);
        if (!source || !target) continue;
        await editor.addConnection(new ClassicPreset.Connection(source, "output", target, "input"));
      }

      await AreaExtensions.zoomAt(area, editor.getNodes());

      if (destroyed) {
        area.destroy();
      }
    }

    void setup();

    return () => {
      destroyed = true;
      area?.destroy();
    };
  }, [activeIds, edges, nodes, onSelectNode, positions, run, selectedNodeId, tick]);

  return <div className="rete-simulation-canvas" ref={containerRef} />;
}

function createSimulationNode(
  graphNode: GraphNode,
  selectedNodeId: string,
  activeIds: ActiveIds,
  response: number,
) {
  const node = new ClassicPreset.Node(graphNode.name_zh || graphNode.id) as SimulationNode;
  node.id = graphNode.id;
  node.macroType = simulationNodeType(graphNode);
  node.category = graphNode.category;
  node.confidence = graphNode.confidence;
  node.response = response;
  node.activeRole =
    graphNode.id === selectedNodeId
      ? "shock"
      : activeIds.sourceNodeIds.has(graphNode.id)
        ? "source"
        : activeIds.targetNodeIds.has(graphNode.id)
          ? "target"
          : "idle";
  node.addInput("input", new ClassicPreset.Input(socket, "in", true));
  node.addOutput("output", new ClassicPreset.Output(socket, "out", true));
  return node;
}

function SimulationReteNode({
  data,
  emit,
  onSelectNode,
}: Parameters<typeof ReactPresets.classic.Node<Schemes>>[0] & {
  onSelectNode: (nodeId: string) => void;
}) {
  const node = data as SimulationNode;
  const inputs = Object.entries(data.inputs).sort(compareIndexedEntries);
  const outputs = Object.entries(data.outputs).sort(compareIndexedEntries);
  const response = node.response ?? 0;
  const activeRole = node.activeRole ?? "idle";

  return (
    <button
      type="button"
      className={`macro-rete-node rete-sim-node macro-rete-${node.macroType ?? "variable"} active-${activeRole}`}
      data-testid="node"
      onClick={() => onSelectNode(data.id)}
    >
      <div className="title" data-testid="title">
        {data.label}
      </div>
      <div className="sim-node-meta">{node.category}</div>
      <div className="sim-node-badges">
        <span>{node.confidence}</span>
        {activeRole !== "idle" ? <strong>{activeRole}</strong> : null}
      </div>
      {response !== 0 ? <div className="sim-node-response">{response.toFixed(2)}</div> : null}
      {outputs.map(([key, output]) =>
        output ? (
          <div className="output" key={key} data-testid={`output-${key}`}>
            <div className="output-title" data-testid="output-title">
              {output.label}
            </div>
            <ReactPresets.classic.RefSocket
              name="output-socket"
              side="output"
              socketKey={key}
              nodeId={data.id}
              emit={emit}
              payload={output.socket}
              data-testid="output-socket"
            />
          </div>
        ) : null,
      )}
      {inputs.map(([key, input]) =>
        input ? (
          <div className="input" key={key} data-testid={`input-${key}`}>
            <ReactPresets.classic.RefSocket
              name="input-socket"
              side="input"
              socketKey={key}
              nodeId={data.id}
              emit={emit}
              payload={input.socket}
              data-testid="input-socket"
            />
            <div className="input-title" data-testid="input-title">
              {input.label}
            </div>
          </div>
        ) : null,
      )}
    </button>
  );
}

function compareIndexedEntries(
  left: [string, { index?: number } | undefined],
  right: [string, { index?: number } | undefined],
) {
  return (left[1]?.index ?? 0) - (right[1]?.index ?? 0);
}

function simulationNodeType(node: GraphNode) {
  if (node.category === "relation_marker" || node.id.includes("stable") || node.node_class === "target") {
    return "condition";
  }
  if (
    node.node_class === "component" ||
    node.node_class === "identity" ||
    node.id.toLowerCase().includes("gdp") ||
    node.id.toLowerCase().includes("leverage")
  ) {
    return "transform";
  }
  return "variable";
}
