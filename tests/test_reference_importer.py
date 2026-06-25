from macrosim.domain.enums import Confidence, RelationClass, Sign
from macrosim.domain.graph import Edge, MacroGraph, Node


def test_domain_models_accept_core_graph_values():
    node = Node(
        node_id="household_income",
        name_zh="居民收入",
        category="household",
        node_class="flow",
        observable=True,
    )
    edge = Edge(
        edge_id="income_to_consumption",
        source="household_income",
        target="household_consumption",
        relation_class=RelationClass.BEHAVIORAL,
        sign=Sign.POSITIVE,
        confidence=Confidence.MEDIUM,
        strength=0.7,
        lag_distribution={"0Q": 0.4, "1Q": 0.6},
    )
    graph = MacroGraph(nodes={node.node_id: node}, edges=[edge], version="test_v1")

    assert graph.nodes["household_income"].observable is True
    assert graph.edges[0].lag_distribution == {"0Q": 0.4, "1Q": 0.6}
