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
