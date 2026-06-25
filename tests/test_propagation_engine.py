from macrosim.domain.enums import Confidence, RelationClass, Sign
from macrosim.domain.graph import Edge, MacroGraph, Node
from macrosim.domain.scenario import Scenario, Shock
from macrosim.engine.propagation import PropagationEngine


def test_propagation_engine_applies_lags_and_path_contributions():
    graph = MacroGraph(
        version="toy_v1",
        nodes={
            "income": Node(node_id="income", name_zh="收入", category="household", node_class="flow"),
            "consumption": Node(node_id="consumption", name_zh="消费", category="household", node_class="flow"),
            "revenue": Node(node_id="revenue", name_zh="收入", category="enterprise", node_class="flow"),
        },
        edges=[
            Edge(
                edge_id="e1",
                source="income",
                target="consumption",
                relation_class=RelationClass.BEHAVIORAL,
                sign=Sign.POSITIVE,
                strength=0.8,
                lag_distribution={"0Q": 0.25, "1Q": 0.75},
                confidence=Confidence.HIGH,
            ),
            Edge(
                edge_id="e2",
                source="consumption",
                target="revenue",
                relation_class=RelationClass.BEHAVIORAL,
                sign=Sign.POSITIVE,
                strength=1.0,
                lag_distribution={"0Q": 1.0},
                confidence=Confidence.HIGH,
            ),
        ],
    )
    scenario = Scenario(
        scenario_id="income_shock",
        name_zh="收入冲击",
        horizon=4,
        shocks=[Shock(node_id="income", start_period="0Q", path={"0Q": 10.0})],
    )

    result = PropagationEngine(graph).run(scenario)

    assert result.responses["income"].values == [10.0, 0.0, 0.0, 0.0]
    assert result.responses["consumption"].values == [2.0, 6.0, 0.0, 0.0]
    assert result.responses["revenue"].values == [2.0, 6.0, 0.0, 0.0]
    assert result.events[0].source == "income"
    assert result.events[0].target == "consumption"

from macrosim.reporting.scenario_report import render_markdown_report


def test_markdown_report_contains_top_responses():
    graph = MacroGraph(
        version="report_v1",
        nodes={
            "a": Node(node_id="a", name_zh="变量A", category="test", node_class="flow"),
            "b": Node(node_id="b", name_zh="变量B", category="test", node_class="flow"),
        },
        edges=[
            Edge(
                edge_id="ab",
                source="a",
                target="b",
                relation_class=RelationClass.BEHAVIORAL,
                sign=Sign.POSITIVE,
                strength=1.0,
            )
        ],
    )
    scenario = Scenario(
        scenario_id="s1",
        name_zh="测试场景",
        horizon=2,
        shocks=[Shock(node_id="a", start_period="0Q", path={"0Q": 3.0})],
    )
    result = PropagationEngine(graph).run(scenario)

    report = render_markdown_report(graph, scenario, result)

    assert "# 测试场景" in report
    assert "| 变量B | b | 3.0000 |" in report
