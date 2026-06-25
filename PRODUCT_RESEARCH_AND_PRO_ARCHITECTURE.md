# 同类产品调研与专业化系统架构建议

调研日期：2026-06-25

## 1. 结论摘要

这个项目不应停留在 Excel、CSV 和 YAML 层。它需要被设计成一个“宏观研究工作台 + 动态仿真引擎 + 图谱模型管理系统”。

调研后可以明确：市面上存在很多相邻产品，但没有一个完全覆盖我们的目标。

- Oxford Economics、Moody's Analytics、NiGEM 这类宏观模型平台，强在全球宏观结构、数据覆盖、基准预测和情景分析。
- EViews、Dynare、GAMS/MPSGE、FRB/US 这类建模工具，强在经济学模型求解、估计、仿真和政策分析。
- Vensim、Stella、AnyLogic、PySD 这类系统动力学工具，强在动态图、因果回路、stock-flow 和多冲击传播。
- Neo4j、TigerGraph、BayesiaLab、causaLens 这类图谱/因果平台，强在关系建模、因果推理、what-if 分析和决策应用。

我们的系统应吸收它们的核心能力，但定位不同：

> 建立一套面向国家宏观系统研究的、可迭代、可解释、可校验、可仿真的动态经济图谱平台。

它不是单纯的预测软件，也不是单纯的系统动力学画图工具，而是把经济学基座、真实时间序列、动态图传播、情景仿真和研究工作流统一起来。

## 2. 产品参照物

### 2.1 商业宏观模型平台

#### Oxford Economics Global Economic Model

官网说明其 Global Economic Model 用于 forecasting、scenario modelling 和 decision-making，覆盖大量经济体，并通过贸易、金融、汇率、商品价格等渠道形成全球联动。

参考：

- [Oxford Economics Global Economic Model](https://www.oxfordeconomics.com/subscriptions/global-economic-model/)
- [Global Economic Model Online](https://www.oxfordeconomics.com/resource/global-economic-model-online/)

可借鉴：

- 多国家、多部门联动。
- 基准预测与替代情景并行。
- 模型在线化、仪表盘化。
- 支持导出、插件和 API。

局限：

- 商业黑箱程度较高。
- 用户通常是在其既有模型上调假设，不是自由构建自己的动态图模型。

#### Moody's Analytics Global Macroeconomic Model / Scenario Studio

Moody's Scenario Studio 支持在多用户环境下创建全球经济情景，并强调 forecast governance、process controls 和对大量时间序列的假设调整。

参考：

- [Moody's Scenario Studio](https://www.economy.com/products/tools/us-macro-forecast-model)
- [Moody's Economic Scenarios](https://www.economy.com/products/alternative-scenarios/standard-scenarios)

可借鉴：

- 情景治理。
- 多用户协作。
- 假设调整与路径一致性。
- 压力测试和监管场景。

局限：

- 更适合金融机构和风险管理场景。
- 模型结构通常不是开放研究者自由编辑的动态图。

#### NiGEM

NiGEM 是 NIESR 维护的全球宏观计量模型，用于 forecasting、scenario building、stress testing。其优势是结构透明度、长期维护和政策机构使用。

参考：

- [NIESR NiGEM Macroeconomic Model](https://niesr.ac.uk/nigem-macroeconomic-model)
- [NiGEM Manual 2023](https://www.niesr.ac.uk/wp-content/uploads/2023/11/NiGEM-Manual-2023.pdf)

可借鉴：

- 结构宏观计量模型。
- 国家模型通过贸易和资本市场联动。
- 情景、压力测试、政策分析。
- 文档化和版本治理。

局限：

- 典型大规模结构方程模型，灵活表达复杂图谱和非线性传播不够自然。

### 2.2 经济学建模与求解工具

#### EViews

EViews 是传统计量、时间序列、预测和模型仿真工具，FRB/US 也提供 EViews 包。

参考：

- [EViews](https://www.eviews.com/)
- [FRB/US in EViews](https://www.federalreserve.gov/econres/us-models-package.htm)

可借鉴：

- 时间序列管理。
- 方程系统估计。
- 预测和模拟。
- 研究人员友好的交互方式。

局限：

- 不适合作为现代动态图谱、数据血缘、仿真任务和协作平台的底座。

#### Dynare

Dynare 是免费开源的宏观模型平台，支持 DSGE、OLG、半结构宏观模型等，用于求解、估计、政策分析、识别和敏感性分析。

参考：

- [Dynare](https://www.dynare.org/)
- [About Dynare](https://www.dynare.org/about/)

可借鉴：

- 经济学模型 DSL。
- 冲击响应、估计和敏感性分析。
- 开源生态。

局限：

- 偏理论宏观模型，不适合直接管理大规模真实指标图谱和异构频率数据。

#### GAMS / MPSGE

MPSGE 是 GAMS 下的应用一般均衡建模工具，服务 CGE/AGE 模型。

参考：

- [GAMS MPSGE Documentation](https://www.gams.com/latest/docs/UG_MPSGE_Intermediate.html)
- [Economic Equilibrium Modeling with GAMS](https://www.gams.com/latest/docs/mpsge.pdf)

可借鉴：

- 方程和约束严谨。
- 适合政策冲击、产业部门、一般均衡。

局限：

- 工程门槛高，不适合做研究者日常交互式动态图工作台。

#### FRB/US

FRB/US 是美联储开发的大规模季度宏观计量模型，用于预测、政策选项分析和研究。

参考：

- [FRB/US Project](https://www.federalreserve.gov/econres/us-models-about.htm)
- [A Guide to FRB/US](https://www.federalreserve.gov/econres/feds/a-guide-to-frbus-a-macroeconomic-model-of-the-united-states.htm)

可借鉴：

- 结构方程与经验拟合结合。
- 预期机制可切换。
- 政策分析和情景模拟。

局限：

- 是特定国家、特定季度模型，不是通用动态图谱平台。

### 2.3 系统动力学与多范式仿真工具

#### Vensim

Vensim 支持因果回路、stock-flow 图和系统动力学仿真。

参考：

- [Vensim Product Overview](https://www.vensim.com/documentation/vensim_brochure_2.html)
- [Vensim Stock and Flow Diagrams](https://www.vensim.com/documentation/usr05.html)

可借鉴：

- 因果回路图。
- stock-flow 表达。
- 时间动态仿真。
- 变量之间的反馈结构。

局限：

- 对宏观时间序列数据库、计量检验、真实数据接入、模型版本治理支持有限。

#### Stella Architect

Stella Architect 支持系统动力学模型、交互界面和在线发布。

参考：

- [Stella Architect](https://www.iseesystems.com/store/products/stella-architect.aspx)
- [Stella Online](https://www.iseesystems.com/store/products/stella-online.aspx)

可借鉴：

- 模型可视化。
- 交互式 flight simulator。
- 面向非技术用户的假设调整界面。

局限：

- 不适合做严肃宏观数据工程和大规模模型版本控制。

#### AnyLogic

AnyLogic 支持 system dynamics、agent-based、discrete-event 多范式混合建模。

参考：

- [AnyLogic System Dynamics](https://www.anylogic.com/use-of-simulation/system-dynamics/)
- [AnyLogic Combined Models](https://www.anylogic.com/resources/articles/how-to-build-a-combined-model-in-anylogic/)

可借鉴：

- 多范式仿真。
- 从总量系统动力学逐步扩展到 agent-based 或 discrete-event。
- 复杂系统实验和可视化。

局限：

- 更像通用仿真 IDE，不是宏观经济研究专用系统。

#### PySD

PySD 可以把 Vensim 或 XMILE 模型转译为 Python，并支持修改、仿真和观察模型。

参考：

- [PySD Documentation](https://pysd.readthedocs.io/)
- [PySD GitHub](https://github.com/SDXorg/pysd)

可借鉴：

- 系统动力学与 Python 数据科学栈结合。
- 模型可程序化运行。
- 可作为早期仿真引擎参考。

局限：

- 它是运行系统动力学模型的库，不是完整产品平台。

### 2.4 图谱、因果与决策平台

#### Neo4j Graph Data Science

Neo4j GDS 提供图算法、图机器学习和关系分析能力。

参考：

- [Neo4j Graph Data Science](https://neo4j.com/product/graph-data-science/)
- [Neo4j GDS Algorithms](https://neo4j.com/docs/graph-data-science/current/algorithms/)

可借鉴：

- 图谱存储。
- 路径、中心性、社区、相似性等图算法。
- 图机器学习和关系预测。

局限：

- 图数据库本身不负责经济学仿真，需要我们自己构建传播引擎。

#### TigerGraph

TigerGraph 强调大规模实时图分析。

参考：

- [TigerGraph](https://tigergraph.com/)
- [TigerGraph Product](https://tigergraph.com/product/)

可借鉴：

- 实时多跳关系分析。
- 大规模图查询。

局限：

- 对本项目早期而言可能过重。

#### BayesiaLab

BayesiaLab 用贝叶斯网络做概率推理、因果推理、模拟、风险分析和决策支持。

参考：

- [Bayesia](https://www.bayesia.com/)
- [BayesiaLab](https://www.bayesia.com/bayesialab)

可借鉴：

- 把专家知识、数据和模型结合成透明概率图。
- 不确定性推理。
- 交互式 scenario simulation。

局限：

- 贝叶斯网络通常偏概率依赖图，宏观 stock-flow、会计恒等式和时序传播需要额外设计。

#### causaLens

causaLens 强调 Causal AI、what-if 场景和决策工作流。

参考：

- [causaLens decisionOps](https://causalai.causalens.com/decisionops/)
- [Causal AI for Data Science Teams](https://causalai.causalens.com/causal-ai-for-data-science-teams/)

可借鉴：

- 因果机制建模。
- what-if 分析。
- 将模型嵌入决策流程。

局限：

- 商业平台，底层模型表达和工程可控性有限。

## 3. 对本项目的产品定位

建议定位为：

> MacroSim Workbench：面向宏观经济研究的动态知识图谱仿真工作台。

核心用户：

- 宏观经济研究人员。
- 政策研究人员。
- 资产配置和宏观策略研究人员。
- 产业链和区域经济研究人员。

核心任务：

- 构建宏观经济结构图谱。
- 管理指标和时间序列。
- 区分会计恒等式、行为机制、经验假设和代理指标。
- 运行冲击传播和情景仿真。
- 解释结果路径和贡献分解。
- 持续验证边的方向、滞后和稳定性。

## 4. 为什么 Excel 和 YAML 不够

Excel 和 YAML 可以作为初始编辑格式，但不能作为系统核心，因为它们缺少：

- 数据血缘。
- 版本控制。
- 权限和审计。
- 模型运行状态。
- 多场景管理。
- 时间序列索引。
- 传播队列。
- 参数估计历史。
- 结果可追溯。
- 图谱查询能力。
- 交互式仿真 UI。
- 任务调度和自动更新。

专业系统至少需要数据库、仿真引擎、模型注册、数据流水线、研究工作台和报告层。

## 5. 推荐专业架构

### 5.1 总体架构

```mermaid
flowchart TB
  subgraph UI["Research Workbench"]
    GraphEditor["动态图谱编辑器"]
    ScenarioStudio["情景工作台"]
    Dashboard["结果仪表盘"]
    Notebook["研究 Notebook"]
  end

  subgraph API["Application Layer"]
    ModelAPI["模型 API"]
    DataAPI["数据 API"]
    SimulationAPI["仿真 API"]
    ValidationAPI["校验 API"]
  end

  subgraph Core["Model Core"]
    GraphStore["动态图谱存储"]
    IdentityEngine["恒等式引擎"]
    PropagationEngine["传播引擎"]
    EstimationEngine["估计引擎"]
    ScenarioEngine["情景引擎"]
    ValidationEngine["关系校验引擎"]
  end

  subgraph Data["Data Platform"]
    SeriesDB["时间序列库"]
    MetadataDB["指标元数据库"]
    ModelRegistry["模型注册表"]
    ResultStore["仿真结果库"]
    ObjectStore["文件/报告存储"]
  end

  subgraph Sources["Data Sources"]
    NBS["统计局"]
    PBOC["央行"]
    MOF["财政部"]
    Customs["海关"]
    Market["市场/商品/汇率"]
    Manual["专家假设"]
  end

  Sources --> Data
  Data --> Core
  Core --> API
  API --> UI
  UI --> API
```

### 5.2 数据层

建议至少拆成四类存储：

1. 关系型数据库：保存模型元数据、用户、版本、场景、参数、任务记录。
2. 时间序列数据库或宽表存储：保存指标历史、变换值、频率转换结果。
3. 图数据库或图表结构：保存节点、边、图版本、路径和传播结构。
4. 对象存储：保存导入文件、报告、图像、快照和仿真产物。

早期可以用：

- PostgreSQL：模型元数据和场景。
- DuckDB 或 Parquet：本地时间序列和仿真结果。
- NetworkX：内存图计算。
- 后期再引入 Neo4j 或 TigerGraph。

### 5.3 模型层

模型不应只是一张边表，而应拆成：

- `ModelGraph`：变量和关系。
- `EquationSystem`：恒等式和结构方程。
- `DataRegistry`：指标数据和变换规则。
- `ParameterSet`：参数版本。
- `Scenario`：外生冲击和假设路径。
- `SimulationRun`：一次仿真任务。
- `ValidationResult`：边和模型的检验结果。

### 5.4 仿真层

仿真引擎需要支持：

- 离散时间步。
- 混频数据。
- 滞后分布。
- 冲击传播队列。
- 多冲击合成。
- 节点聚合函数。
- 线性、非线性和状态依赖传播。
- 会计恒等式硬约束。
- 不确定性区间。
- 贡献分解。

### 5.5 研究工作台

前端不是普通 dashboard，而应包括：

- 图谱编辑器：新增节点、边、关系类型、置信度。
- 情景编辑器：定义冲击、路径、持续时间和强度。
- 传播可视化：查看冲击如何沿图扩散。
- 时间线视图：查看每个变量在不同 lag 后的响应。
- 贡献分解：查看某个结果由哪些路径贡献。
- 模型审计：查看参数来源、版本、校验状态。
- Notebook 集成：允许研究人员写 Python/R 分析并回写模型。

## 6. 技术选型建议

### 6.1 第一阶段：研究级原型

目标：快速构建可运行的动态图仿真 MVP。

建议技术：

- Python。
- pandas / Polars。
- DuckDB / Parquet。
- NetworkX。
- statsmodels / scikit-learn。
- FastAPI。
- Streamlit 或 Dash。

优点：

- 快。
- 适合研究人员。
- 便于做数据实验和算法迭代。

缺点：

- 多用户协作和复杂权限较弱。
- 图谱编辑体验有限。

### 6.2 第二阶段：专业工作台

目标：形成稳定的研究平台。

建议技术：

- Backend：FastAPI 或 Django。
- Database：PostgreSQL。
- Time Series：TimescaleDB、DuckDB/Parquet 或 ClickHouse。
- Graph：NetworkX 起步，Neo4j 可选。
- Simulation Workers：Celery/RQ/Arq + Redis。
- Frontend：React + TypeScript。
- Graph UI：React Flow、Sigma.js 或 Cytoscape.js。
- Notebook：JupyterHub 或嵌入式 notebook workflow。

优点：

- 适合长期维护。
- 支持多用户、多场景、多版本。
- 能做专业 UI。

缺点：

- 工程成本明显上升。

### 6.3 第三阶段：机构级平台

目标：服务团队协作、自动接数、模型治理和生产化运行。

建议增强：

- 数据血缘：OpenLineage / Marquez 类能力。
- 工作流调度：Dagster / Prefect / Airflow。
- 实验管理：MLflow 或自研 model run registry。
- 权限审计：RBAC、审计日志、模型发布流程。
- 图数据库：Neo4j 或 TigerGraph。
- 报告发布：自动生成 PDF、HTML、交互式报告。
- API：给其他系统调用情景和结果。

## 7. 核心数据模型

### 7.1 Node

```yaml
node_id: household_consumption
name_zh: 居民消费
node_class: flow
sector: household
frequency: quarterly
unit: CNY
observable: true
series_id: nbs_household_consumption
state_type: endogenous
description: 居民部门最终消费支出
```

### 7.2 Edge

```yaml
edge_id: income_to_consumption
source: household_income
target: household_consumption
relation_class: behavioral
sign: positive
lag_distribution:
  0Q: 0.40
  1Q: 0.45
  2Q: 0.15
propagation_function: marginal_propensity_to_consume
parameter_set: baseline_2026_v1
confidence: medium
validation_status: untested
```

### 7.3 Scenario

```yaml
scenario_id: real_estate_downturn_10pct
name_zh: 地产销售下行 10%
horizon: 12Q
shocks:
  - node_id: commercial_housing_sales_area
    start: 2026Q3
    path:
      2026Q3: -0.10
      2026Q4: -0.10
      2027Q1: -0.06
      2027Q2: -0.03
```

### 7.4 SimulationRun

```yaml
run_id: sim_20260625_001
model_version: macro_graph_v0.2
parameter_set: baseline_2026_v1
scenario_id: real_estate_downturn_10pct
started_at: 2026-06-25T10:00:00
status: completed
outputs:
  - gdp_path
  - cpi_path
  - fiscal_revenue_path
  - propagation_paths
  - contribution_decomposition
```

## 8. 与现有文件的关系

现有 CSV/YAML/Excel 不应废弃，而应降级为导入导出格式：

- `macro_nodes.csv` -> 导入到 `nodes` 表。
- `macro_edges.csv` -> 导入到 `edges` 表。
- `relation_types.csv` -> 导入到 `relation_types` 表。
- `macro_model.yaml` -> 作为模型快照。
- `macro_model.xlsx` -> 作为人工审阅和批量编辑格式。

系统内部应使用数据库和版本化模型对象。

## 9. 第一版 MVP 建议

第一版不要做成完整大平台，建议做一个本地研究工作台：

### 9.1 MVP 功能

- 导入当前节点边表。
- 显示动态图谱。
- 区分恒等式、行为关系、假设关系。
- 定义 2-3 个基础部门模型。
- 定义一个情景，例如利率下降、地产销售下降、PPI 上升。
- 跑离散时间仿真。
- 展示冲击传播路径和变量响应曲线。
- 输出一份场景报告。

### 9.2 MVP 技术

- Python + FastAPI。
- DuckDB + Parquet。
- NetworkX。
- Streamlit 或 React Flow。
- statsmodels。

### 9.3 MVP 成功标准

- 能把一个冲击沿图传播 4 到 12 个季度。
- 能解释每个结果变量受到哪些路径影响。
- 能保存模型版本、场景版本和仿真结果。
- 能把低置信度边排除或纳入敏感性测试。

## 10. 架构决策建议

### ADR-006：Excel/YAML 作为交换格式，不作为系统核心

决策：保留 Excel/YAML/CSV 用于导入导出和人工审阅，但系统核心使用数据库、模型注册和仿真状态存储。

理由：

- 仿真系统需要状态、版本、任务、结果和审计。
- 文件格式无法可靠支持多场景、多版本和多用户。

代价：

- 需要增加数据模型和后端工程。

### ADR-007：先做研究级工作台，再做机构级平台

决策：第一阶段使用 Python 技术栈快速形成可运行研究工具，第二阶段再升级为 Web 平台。

理由：

- 当前最大风险是模型机制是否合理，而不是并发和权限。
- Python 生态更适合宏观研究迭代。

代价：

- 后期可能需要重构 UI 和任务系统。

### ADR-008：图数据库延后引入

决策：第一阶段使用 NetworkX + PostgreSQL/DuckDB 管理图谱，等图规模和查询需求上来后再引入 Neo4j/TigerGraph。

理由：

- 当前图规模很小，图数据库不是瓶颈。
- 过早引入图数据库会增加部署和维护成本。

代价：

- 早期高级图查询能力有限。

### ADR-009：仿真引擎自研，参考系统动力学工具

决策：不直接依赖 Vensim/Stella/AnyLogic 作为核心引擎，而是参考其 stock-flow、因果回路和场景设计，自研宏观专用传播引擎。

理由：

- 本项目需要深度结合宏观时间序列、会计恒等式、计量检验和动态图谱。
- 通用系统动力学软件难以满足宏观研究数据治理需求。

代价：

- 自研引擎需要严格测试和持续校验。

## 11. 下一步建议

下一步应从“文档设计”进入“研究级 MVP”：

1. 定义系统内部数据模型。
2. 建立 DuckDB/Parquet 的本地数据仓。
3. 把现有节点边 CSV 导入成版本化模型。
4. 实现一个最小 `PropagationEngine`。
5. 实现一个二部门或三部门模型样例。
6. 做一个简单 UI 展示图谱、情景和传播结果。

做到这一步后，我们就能真正判断：动态图谱仿真这个方向是否能产生研究价值，而不是停留在概念层。

