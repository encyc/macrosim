import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { NodeEditor, ClassicPreset, getUID } from "rete";
import type { GetSchemes } from "rete";
import { AreaPlugin, AreaExtensions } from "rete-area-plugin";
import { ConnectionPlugin, Presets as ConnectionPresets } from "rete-connection-plugin";
import { ReactPlugin, Presets as ReactPresets } from "rete-react-plugin";

const socket = new ClassicPreset.Socket("macro-flow");

type Schemes = GetSchemes<
  ClassicPreset.Node,
  ClassicPreset.Connection<ClassicPreset.Node, ClassicPreset.Node>
>;

type AreaExtra = ReactPresets.classic.ReactArea2D<Schemes>;

function createMacroNode(label: string, nodeType: string) {
  const node = new ClassicPreset.Node(label);
  node.addInput("input", new ClassicPreset.Input(socket, "in", true));
  node.addOutput("output", new ClassicPreset.Output(socket, "out", true));
  node.addControl(
    "function",
    new ClassicPreset.InputControl("text", {
      initial: nodeType === "condition" ? "abs(input) > threshold" : "target += source_delta",
    }),
  );
  node.addControl(
    "threshold",
    new ClassicPreset.InputControl("number", {
      initial: nodeType === "condition" ? 0.5 : 0,
    }),
  );
  return node;
}

export default function ReteBuilder() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const editorRef = useRef<NodeEditor<Schemes> | null>(null);
  const areaRef = useRef<AreaPlugin<Schemes, AreaExtra> | null>(null);
  const nodeTypesRef = useRef(new Map<string, string>());
  const [summary, setSummary] = useState({ nodes: 0, connections: 0 });

  useEffect(() => {
    let destroyed = false;

    async function setup() {
      if (!containerRef.current) return;

      const editor = new NodeEditor<Schemes>();
      const area = new AreaPlugin<Schemes, AreaExtra>(containerRef.current);
      const connection = new ConnectionPlugin<Schemes, AreaExtra>();
      const render = new ReactPlugin<Schemes, AreaExtra>({ createRoot });

      render.addPreset(ReactPresets.classic.setup());
      connection.addPreset(ConnectionPresets.classic.setup());

      editor.use(area);
      area.use(connection);
      area.use(render);

      AreaExtensions.simpleNodesOrder(area);
      AreaExtensions.selectableNodes(area, AreaExtensions.selector(), {
        accumulating: AreaExtensions.accumulateOnCtrl(),
      });

      editor.addPipe((context) => {
        if (
          context.type === "nodecreated" ||
          context.type === "noderemoved" ||
          context.type === "connectioncreated" ||
          context.type === "connectionremoved"
        ) {
          queueMicrotask(() => {
            setSummary({
              nodes: editor.getNodes().length,
              connections: editor.getConnections().length,
            });
          });
        }
        return context;
      });

      const variable = createMacroNode("M2", "variable");
      const transform = createMacroNode("Credit transmission", "transform");
      const outcome = createMacroNode("GDP response", "variable");
      nodeTypesRef.current.set(variable.id, "variable");
      nodeTypesRef.current.set(transform.id, "transform");
      nodeTypesRef.current.set(outcome.id, "variable");

      await editor.addNode(variable);
      await editor.addNode(transform);
      await editor.addNode(outcome);
      await area.translate(variable.id, { x: 80, y: 120 });
      await area.translate(transform.id, { x: 430, y: 120 });
      await area.translate(outcome.id, { x: 800, y: 120 });
      await editor.addConnection(new ClassicPreset.Connection(variable, "output", transform, "input"));
      await editor.addConnection(new ClassicPreset.Connection(transform, "output", outcome, "input"));
      await AreaExtensions.zoomAt(area, editor.getNodes());

      if (destroyed) {
        area.destroy();
        return;
      }
      editorRef.current = editor;
      areaRef.current = area;
      setSummary({
        nodes: editor.getNodes().length,
        connections: editor.getConnections().length,
      });
    }

    void setup();

    return () => {
      destroyed = true;
      areaRef.current?.destroy();
      areaRef.current = null;
      editorRef.current = null;
    };
  }, []);

  async function addNode(nodeType: string) {
    const editor = editorRef.current;
    const area = areaRef.current;
    if (!editor || !area) return;
    const node = createMacroNode(`${nodeType} ${getUID()}`, nodeType);
    nodeTypesRef.current.set(node.id, nodeType);
    await editor.addNode(node);
    await area.translate(node.id, {
      x: 160 + editor.getNodes().length * 35,
      y: 260 + editor.getNodes().length * 20,
    });
    setSummary({
      nodes: editor.getNodes().length,
      connections: editor.getConnections().length,
    });
  }

  function exportModel() {
    const editor = editorRef.current;
    if (!editor) return "[]";
    return JSON.stringify(
      {
        nodes: editor.getNodes().map((node) => ({
          id: node.id,
          label: node.label,
          type: nodeTypesRef.current.get(node.id) ?? "unknown",
        })),
        connections: editor.getConnections().map((connection) => ({
          id: connection.id,
          source: connection.source,
          target: connection.target,
          sourceOutput: connection.sourceOutput,
          targetInput: connection.targetInput,
        })),
      },
      null,
      2,
    );
  }

  return (
    <section className="rete-builder-shell">
      <aside className="rete-builder-sidebar">
        <h2>Rete Builder Prototype</h2>
        <p>Node/socket/control-first editor, closer to Dify or ComfyUI style composition.</p>
        <button type="button" onClick={() => addNode("variable")}>
          Add variable node
        </button>
        <button type="button" onClick={() => addNode("transform")}>
          Add transform node
        </button>
        <button type="button" onClick={() => addNode("condition")}>
          Add condition node
        </button>
        <div className="rete-builder-summary">
          <strong>{summary.nodes}</strong> nodes
          <strong>{summary.connections}</strong> connections
        </div>
      </aside>
      <div className="rete-builder-canvas" ref={containerRef} />
      <aside className="rete-builder-export">
        <h3>Model draft</h3>
        <pre>{exportModel()}</pre>
      </aside>
    </section>
  );
}
