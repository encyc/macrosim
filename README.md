# 宏观经济关系图数字化模型

本文件包把你提供的宏观经济关系图拆成了可计算的 **节点表 + 边表 + 模型配置**。

## 文件清单

- `macro_nodes.csv`：节点表，共 159 个节点。
- `macro_edges.csv`：边表，共 208 条关系。
- `relation_types.csv`：关系类型字典，对应原图颜色和建模含义。
- `data_dictionary.csv`：字段说明。
- `macro_model.json`：完整 JSON 版模型。
- `macro_model.yaml`：完整 YAML 版模型，适合人工维护。
- `macro_core_graph.mmd`：核心骨架 Mermaid 图，可直接在支持 Mermaid 的工具里渲染。
- `macro_model.xlsx`：Excel 工作簿，包含上述主要表格，适合人工继续编辑。
- `MODEL_REVIEW_AND_ROADMAP.md`：对当前图谱产物的评估、缺口和工程路线图。
- `SIMULATION_ARCHITECTURE.md`：国家宏观系统仿真模型的建模哲学、动态传播图架构和分阶段实施方案。
- `PRODUCT_RESEARCH_AND_PRO_ARCHITECTURE.md`：同类产品调研、能力对比和专业化系统架构建议。

## MVP 开发命令

```bash
python -m venv .venv
source .venv/bin/activate
python -m pip install -e ".[dev]"
pytest
macrosim import-reference --nodes reference/macro_nodes.csv --edges reference/macro_edges.csv --db data/warehouse/macrosim.duckdb
streamlit run src/macrosim/workbench_app.py
```

## 建模建议

第一阶段不要直接上复杂因果模型，先把这套图谱作为“结构约束”：

1. 给 `macro_nodes.csv` 里的可观测指标绑定真实时间序列。
2. 用 `macro_edges.csv` 的 `relation_type/sign/lag_periods` 做先验。
3. 对每条边做相关性、滞后相关、Granger、VAR/BVAR 或状态空间模型检验。
4. 把 `confidence=low` 的边作为候选关系，不要直接放进核心预测模型。
5. 把 `accounting_identity` 类型的边作为硬约束，例如：
   - 支出法GDP = 投资 + 消费 + 净出口
   - 生产法GDP = 第一产业 + 第二产业 + 第三产业
   - 名义GDP ≈ 实际GDP × GDP平减指数
   - 宏观杠杆率 = 债务总规模 / 名义GDP

## MVP 系统方向

当前 CSV/YAML/Excel 文件作为导入导出和人工审阅格式保留。MVP 的系统核心会迁移到 Python package、DuckDB 模型仓库、NetworkX 图传播引擎、CLI/API/UI 三个入口，并用 `docs/MVP_ACCEPTANCE.md` 定义验收标准。

## 注意

这版是根据图片进行的人工数字化和经济逻辑补齐。原图线条非常密集，部分边的方向和滞后期需要后续用真实数据校验。
