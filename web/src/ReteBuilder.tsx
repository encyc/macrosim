import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { NodeEditor, ClassicPreset, getUID } from "rete";
import type { GetSchemes } from "rete";
import { AreaPlugin, AreaExtensions } from "rete-area-plugin";
import { ConnectionPlugin, Presets as ConnectionPresets } from "rete-connection-plugin";
import { ReactPlugin, Presets as ReactPresets } from "rete-react-plugin";
import type { GraphDraftPayload } from "./types";

const socket = new ClassicPreset.Socket("macro-flow");

const NODE_LIBRARY = [
  {
    type: "variable",
    title: "变量节点",
    detail: "宏观指标、政策量、市场价格或结果变量",
  },
  {
    type: "transform",
    title: "传导函数",
    detail: "表达弹性、滞后、权重和线性/非线性变换",
  },
  {
    type: "condition",
    title: "触发条件",
    detail: "为阈值、状态切换和情景约束建模",
  },
];

type MacroNodeSpec = {
  id: string;
  label: string;
  type: string;
  role: string;
  x: number;
  y: number;
};

type MacroEdgeSpec = {
  source: string;
  target: string;
  relation: string;
};

const INITIAL_MACRO_NODES: MacroNodeSpec[] = [
  { id: "CB", label: "央行", type: "variable", role: "货币政策与基础流动性", x: 0, y: 0 },
  { id: "BANK", label: "银行体系", type: "transform", role: "信用派生与融资供给", x: 280, y: 0 },
  { id: "TSF", label: "社会融资规模", type: "variable", role: "实体融资总量", x: 560, y: -90 },
  { id: "M2", label: "M2", type: "variable", role: "广义货币供给", x: 560, y: 90 },
  { id: "INV", label: "投资", type: "variable", role: "总需求投资分项", x: 840, y: -120 },
  { id: "RE", label: "地产市场", type: "variable", role: "居民中长期贷款与地产成交", x: 840, y: 30 },
  { id: "CONS", label: "消费", type: "variable", role: "居民信用与消费需求", x: 840, y: 180 },

  { id: "BOND", label: "国债", type: "variable", role: "中央财政融资来源", x: 0, y: 360 },
  { id: "TAX", label: "增值税/消费税/进口税", type: "variable", role: "中央财政税基", x: 0, y: 510 },
  { id: "CF", label: "中央财政", type: "transform", role: "财政收入与转移支付", x: 280, y: 435 },
  { id: "SPB", label: "一般/专项债", type: "variable", role: "地方财政债务融资", x: 0, y: 660 },
  { id: "LAND", label: "土地出让金/土地税费", type: "variable", role: "地方财政土地收入", x: 0, y: 810 },
  { id: "LF", label: "地方财政", type: "transform", role: "地方财政支出主体", x: 560, y: 585 },
  { id: "INFRA", label: "基础投资", type: "variable", role: "基建支出形成投资", x: 840, y: 585 },

  { id: "NX", label: "净出口", type: "variable", role: "支出法 GDP 外需分项", x: 840, y: 330 },
  { id: "EGDP", label: "支出法GDP", type: "transform", role: "投资、消费、净出口合成", x: 1120, y: 80 },

  { id: "AGRI", label: "农林牧渔", type: "variable", role: "第一产业代理指标", x: 0, y: 1080 },
  { id: "P1", label: "第一产业", type: "transform", role: "生产法第一产业", x: 280, y: 1080 },
  { id: "IND", label: "工业增加值", type: "variable", role: "第二产业工业代理", x: 0, y: 1230 },
  { id: "CONSTR", label: "建筑业", type: "variable", role: "第二产业建筑代理", x: 0, y: 1380 },
  { id: "P2", label: "第二产业", type: "transform", role: "生产法第二产业", x: 280, y: 1305 },
  { id: "SPMI", label: "服务业PMI", type: "variable", role: "服务业景气代理", x: 0, y: 1530 },
  { id: "RETAIL", label: "社零", type: "variable", role: "服务消费代理", x: 0, y: 1680 },
  { id: "HOUSE", label: "商品房销售面积同比", type: "variable", role: "地产相关服务代理", x: 0, y: 1830 },
  { id: "P3", label: "第三产业", type: "transform", role: "生产法第三产业", x: 280, y: 1680 },
  { id: "PGDP", label: "生产法GDP", type: "transform", role: "三次产业合成", x: 560, y: 1380 },
  { id: "RGDP", label: "实际GDP", type: "variable", role: "剔除价格后的实际产出", x: 840, y: 1380 },

  { id: "WTI", label: "WTI原油现货", type: "variable", role: "外部大宗商品价格冲击", x: 560, y: 930 },
  { id: "PPI", label: "PPI", type: "transform", role: "工业品价格传导", x: 840, y: 930 },
  { id: "CPI", label: "CPI", type: "transform", role: "居民消费价格", x: 1120, y: 930 },
  { id: "DEFL", label: "GDP平减指数", type: "transform", role: "名义与实际 GDP 的价格桥", x: 1120, y: 1200 },
  { id: "NGDP", label: "名义GDP", type: "variable", role: "货币量、价格与实际产出的名义总量", x: 1400, y: 1060 },

  { id: "UNEMP", label: "失业率", type: "variable", role: "就业压力", x: 840, y: 1680 },
  { id: "STABLE", label: "稳增长", type: "condition", role: "政策目标状态", x: 1120, y: 1530 },
  { id: "DEBT", label: "债务总规模", type: "variable", role: "宏观债务存量", x: 1120, y: 1800 },
  { id: "LEV", label: "宏观杠杆率", type: "transform", role: "债务规模 / 名义 GDP", x: 1400, y: 1680 },
];

const INITIAL_MACRO_EDGES: MacroEdgeSpec[] = [
  { source: "CB", target: "BANK", relation: "流动性" },
  { source: "BANK", target: "TSF", relation: "信用派生" },
  { source: "BANK", target: "M2", relation: "货币派生" },
  { source: "TSF", target: "INV", relation: "企业中长期贷款" },
  { source: "TSF", target: "RE", relation: "居民中长期贷款" },
  { source: "TSF", target: "CONS", relation: "居民信用" },
  { source: "BOND", target: "CF", relation: "财政融资" },
  { source: "TAX", target: "CF", relation: "财政收入" },
  { source: "CF", target: "LF", relation: "转移支付" },
  { source: "SPB", target: "LF", relation: "地方债融资" },
  { source: "LAND", target: "LF", relation: "土地财政" },
  { source: "LF", target: "INFRA", relation: "基建支出" },
  { source: "INFRA", target: "INV", relation: "投资形成" },
  { source: "INV", target: "EGDP", relation: "支出法分项" },
  { source: "CONS", target: "EGDP", relation: "支出法分项" },
  { source: "NX", target: "EGDP", relation: "支出法分项" },
  { source: "AGRI", target: "P1", relation: "代理指标" },
  { source: "IND", target: "P2", relation: "代理指标" },
  { source: "CONSTR", target: "P2", relation: "代理指标" },
  { source: "SPMI", target: "P3", relation: "代理指标" },
  { source: "RETAIL", target: "P3", relation: "代理指标" },
  { source: "HOUSE", target: "P3", relation: "代理指标" },
  { source: "P1", target: "PGDP", relation: "生产法合成" },
  { source: "P2", target: "PGDP", relation: "生产法合成" },
  { source: "P3", target: "PGDP", relation: "生产法合成" },
  { source: "PGDP", target: "RGDP", relation: "实际产出" },
  { source: "WTI", target: "PPI", relation: "价格传导" },
  { source: "PPI", target: "CPI", relation: "价格传导" },
  { source: "PPI", target: "DEFL", relation: "平减指数" },
  { source: "CPI", target: "DEFL", relation: "平减指数" },
  { source: "RGDP", target: "NGDP", relation: "实际量" },
  { source: "DEFL", target: "NGDP", relation: "价格量" },
  { source: "M2", target: "NGDP", relation: "货币与名义总量" },
  { source: "EGDP", target: "STABLE", relation: "稳增长目标" },
  { source: "RGDP", target: "STABLE", relation: "稳增长目标" },
  { source: "UNEMP", target: "STABLE", relation: "就业约束" },
  { source: "DEBT", target: "LEV", relation: "债务分子" },
  { source: "NGDP", target: "LEV", relation: "名义 GDP 分母" },
];

type Schemes = GetSchemes<
  ClassicPreset.Node,
  ClassicPreset.Connection<ClassicPreset.Node, ClassicPreset.Node>
>;

type AreaExtra = ReactPresets.classic.ReactArea2D<Schemes>;

type TypedMacroNode = ClassicPreset.Node & {
  macroType?: string;
};

function createMacroNode(label: string, nodeType: string, role?: string) {
  const node = new ClassicPreset.Node(label) as TypedMacroNode;
  node.macroType = nodeType;
  node.addInput("input", new ClassicPreset.Input(socket, "in", true));
  node.addOutput("output", new ClassicPreset.Output(socket, "out", true));
  node.addControl(
    "role",
    new ClassicPreset.InputControl("text", {
      initial: role ?? defaultRoleForType(nodeType),
    }),
  );
  if (nodeType === "condition") {
    node.addControl(
      "threshold",
      new ClassicPreset.InputControl("number", {
        initial: 0.5,
      }),
    );
  }
  return node;
}

function StyledMacroNode(props: Parameters<typeof ReactPresets.classic.Node<Schemes>>[0]) {
  const macroType = (props.data as TypedMacroNode).macroType ?? "variable";
  const inputs = Object.entries(props.data.inputs).sort(compareIndexedEntries);
  const outputs = Object.entries(props.data.outputs).sort(compareIndexedEntries);
  const controls = Object.entries(props.data.controls).sort(compareIndexedEntries);

  return (
    <div
      className={`macro-rete-node macro-rete-${macroType}`}
      data-testid="node"
    >
      <div className="title" data-testid="title">
        {props.data.label}
      </div>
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
              nodeId={props.data.id}
              emit={props.emit}
              payload={output.socket}
              data-testid="output-socket"
            />
          </div>
        ) : null,
      )}
      {controls.map(([key, control]) =>
        control ? (
          <ReactPresets.classic.RefControl
            key={key}
            name="control"
            emit={props.emit}
            payload={control}
            data-testid={`control-${key}`}
          />
        ) : null,
      )}
      {inputs.map(([key, input]) =>
        input ? (
          <div className="input" key={key} data-testid={`input-${key}`}>
            <ReactPresets.classic.RefSocket
              name="input-socket"
              side="input"
              socketKey={key}
              nodeId={props.data.id}
              emit={props.emit}
              payload={input.socket}
              data-testid="input-socket"
            />
            {!input.control || !input.showControl ? (
              <div className="input-title" data-testid="input-title">
                {input.label}
              </div>
            ) : null}
            {input.control && input.showControl ? (
              <ReactPresets.classic.RefControl
                name="input-control"
                emit={props.emit}
                payload={input.control}
                data-testid="input-control"
              />
            ) : null}
          </div>
        ) : null,
      )}
    </div>
  );
}

function compareIndexedEntries(
  left: [string, { index?: number } | undefined],
  right: [string, { index?: number } | undefined],
) {
  return (left[1]?.index ?? 0) - (right[1]?.index ?? 0);
}

function defaultRoleForType(nodeType: string) {
  if (nodeType === "condition") return "abs(input) > threshold";
  if (nodeType === "transform") return "target += f(source, lag, weight)";
  return "macro variable";
}

export default function ReteBuilder({
  projectId,
  onSaveDraft,
}: {
  projectId?: string;
  onSaveDraft?: (draft: GraphDraftPayload) => Promise<void>;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const editorRef = useRef<NodeEditor<Schemes> | null>(null);
  const areaRef = useRef<AreaPlugin<Schemes, AreaExtra> | null>(null);
  const nodeTypesRef = useRef(new Map<string, string>());
  const connectionRelationsRef = useRef(new Map<string, string>());
  const [summary, setSummary] = useState({ nodes: 0, connections: 0 });
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  useEffect(() => {
    let destroyed = false;

    async function setup() {
      if (!containerRef.current) return;

      const editor = new NodeEditor<Schemes>();
      const area = new AreaPlugin<Schemes, AreaExtra>(containerRef.current);
      const connection = new ConnectionPlugin<Schemes, AreaExtra>();
      const render = new ReactPlugin<Schemes, AreaExtra>({ createRoot });

      render.addPreset(
        ReactPresets.classic.setup({
          customize: {
            node: () => StyledMacroNode,
          },
        }),
      );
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

      const macroNodes = new Map<string, ClassicPreset.Node>();
      for (const spec of INITIAL_MACRO_NODES) {
        const node = createMacroNode(spec.label, spec.type, spec.role);
        macroNodes.set(spec.id, node);
        nodeTypesRef.current.set(node.id, spec.type);
        await editor.addNode(node);
        await area.translate(node.id, { x: spec.x, y: spec.y });
      }

      for (const edge of INITIAL_MACRO_EDGES) {
        const source = macroNodes.get(edge.source);
        const target = macroNodes.get(edge.target);
        if (!source || !target) continue;
        const connection = new ClassicPreset.Connection(source, "output", target, "input");
        await editor.addConnection(connection);
        connectionRelationsRef.current.set(connection.id, edge.relation);
      }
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

  function exportModelData(): GraphDraftPayload {
    const editor = editorRef.current;
    const area = areaRef.current;
    if (!editor) {
      return { name: "宏观核心图谱", nodes: [], edges: [], layout: {} };
    }
    const nodeLayout = Object.fromEntries(
      editor.getNodes().map((node) => {
        const position = area?.nodeViews.get(node.id)?.position ?? { x: 0, y: 0 };
        return [node.id, { x: position.x, y: position.y }];
      }),
    );
    return {
      name: "宏观核心图谱",
      status: "draft",
      source: "rete_builder",
      nodes: editor.getNodes().map((node) => ({
        id: node.id,
        label: node.label,
        type: nodeTypesRef.current.get(node.id) ?? "unknown",
      })),
      edges: editor.getConnections().map((connection) => ({
        id: connection.id,
        source: connection.source,
        target: connection.target,
        relation: connectionRelationsRef.current.get(connection.id) ?? "manual",
        sourceOutput: connection.sourceOutput,
        targetInput: connection.targetInput,
      })),
      layout: {
        nodes: nodeLayout,
      },
    };
  }

  function exportModel() {
    return JSON.stringify(exportModelData(), null, 2);
  }

  async function saveDraft() {
    if (!onSaveDraft || !projectId) {
      setSaveMessage("Project API unavailable");
      return;
    }
    setSaving(true);
    setSaveMessage(null);
    try {
      await onSaveDraft(exportModelData());
      setSaveMessage("Draft saved");
    } catch (caught) {
      setSaveMessage(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rete-builder-shell" aria-label="Macro model composer">
      <aside className="composer-sidebar">
        <div className="panel-heading">
          <span className="eyebrow">Node library</span>
          <h2>模型积木</h2>
          <p>已按之前数字化的宏观经济关系图初始化，可继续增补变量、传导函数和条件。</p>
        </div>

        <div className="node-library">
          {NODE_LIBRARY.map((item) => (
            <button
              type="button"
              key={item.type}
              className={`node-library-item ${item.type}`}
              onClick={() => addNode(item.type)}
            >
              <span aria-hidden="true" />
              <strong>{item.title}</strong>
              <small>{item.detail}</small>
            </button>
          ))}
        </div>

        <div className="metric-grid">
          <div>
            <strong>{summary.nodes}</strong>
            <span>节点</span>
          </div>
          <div>
            <strong>{summary.connections}</strong>
            <span>连接</span>
          </div>
        </div>

        <div className="composer-note">
          <strong>当前图谱</strong>
          <p>核心链路来自 reference/macro_core_graph.mmd，连接关系会同步导出到模型草稿。</p>
        </div>
      </aside>

      <main className="composer-stage">
        <div className="stage-toolbar">
          <div>
            <span className="eyebrow">Canvas</span>
            <h2>宏观经济图谱编排</h2>
          </div>
          <div className="stage-actions" aria-label="Canvas status">
            <span>36 macro nodes</span>
            <span>38 relations</span>
            <span>Rete editable</span>
          </div>
        </div>
        <div className="rete-builder-canvas" ref={containerRef} />
      </main>

      <aside className="composer-inspector">
        <div className="panel-heading">
          <span className="eyebrow">Inspector</span>
          <h2>模型草稿</h2>
          <p>实时导出当前节点和连接，后续可接入版本化保存与校验。</p>
        </div>
        <button
          type="button"
          className="primary"
          disabled={saving || !projectId}
          onClick={saveDraft}
        >
          {saving ? "Saving" : "保存图谱草稿"}
        </button>
        {saveMessage ? <p className="save-message">{saveMessage}</p> : null}
        <div className="readiness-list">
          <div>
            <span className={summary.nodes >= INITIAL_MACRO_NODES.length ? "ready" : ""} />
            <strong>核心链路</strong>
            <small>
              {summary.nodes >= INITIAL_MACRO_NODES.length
                ? "已导入宏观核心节点"
                : `目标 ${INITIAL_MACRO_NODES.length} 个节点`}
            </small>
          </div>
          <div>
            <span className={summary.connections >= INITIAL_MACRO_EDGES.length ? "ready" : ""} />
            <strong>连接关系</strong>
            <small>
              {summary.connections >= INITIAL_MACRO_EDGES.length
                ? "已导入原图关系"
                : `目标 ${INITIAL_MACRO_EDGES.length} 条连接`}
            </small>
          </div>
        </div>
        <pre className="model-draft">{exportModel()}</pre>
      </aside>
    </section>
  );
}
