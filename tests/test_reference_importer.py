from macrosim.domain.enums import Confidence, RelationClass, Sign
from macrosim.domain.graph import Edge, MacroGraph, Node
from macrosim.io.reference_importer import load_reference_graph


def test_load_reference_graph_from_mini_fixtures():
    graph = load_reference_graph(
        "tests/fixtures/mini_nodes.csv",
        "tests/fixtures/mini_edges.csv",
        "mini_v1",
    )

    assert graph.version == "mini_v1"
    assert len(graph.nodes) == 3
    assert len(graph.edges) == 2
    assert graph.nodes["household_income"].observable is True

    first_edge = graph.edges[0]
    assert first_edge.relation_class == RelationClass.BEHAVIORAL
    assert first_edge.strength == 0.7
    assert first_edge.lag_distribution == {"0Q": 0.5, "1Q": 0.5}
    assert graph.validate_endpoints() == []

    assert graph.nodes["household_income"].sub_category == "income"
    assert first_edge.relation_type == "consumption"
    assert first_edge.direction == "source_to_target"
    assert first_edge.extraction_basis == "manual"


def test_domain_models_accept_core_graph_values():
    node = Node(
        node_id="household_income",
        name_zh="居民收入",
        category="household",
        sub_category="income",
        node_class="flow",
        observable=True,
        weight_or_share="primary",
        notes="Reference metadata",
    )
    target = Node(
        node_id="household_consumption",
        name_zh="居民消费",
        category="household",
        node_class="flow",
    )
    edge = Edge(
        edge_id="income_to_consumption",
        source="household_income",
        target="household_consumption",
        relation_class=RelationClass.BEHAVIORAL,
        relation_type="liquidity",
        direction="source_to_target",
        frequency="Q",
        extraction_basis="reference/macro_edges.csv",
        sign=Sign.POSITIVE,
        confidence=Confidence.MEDIUM,
        strength=0.7,
        lag_distribution={"0Q": 0.4, "1Q": 0.6},
    )
    graph = MacroGraph(
        nodes={node.node_id: node, target.node_id: target},
        edges=[edge],
        version="test_v1",
    )

    assert graph.nodes["household_income"].observable is True
    assert graph.nodes["household_income"].sub_category == "income"
    assert graph.nodes["household_income"].weight_or_share == "primary"
    assert graph.nodes["household_income"].notes == "Reference metadata"
    assert graph.edges[0].relation_type == "liquidity"
    assert graph.edges[0].direction == "source_to_target"
    assert graph.edges[0].frequency == "Q"
    assert graph.edges[0].extraction_basis == "reference/macro_edges.csv"
    assert graph.edges[0].lag_distribution == {"0Q": 0.4, "1Q": 0.6}
    assert graph.validate_endpoints() == []

    restored = MacroGraph.model_validate_json(graph.model_dump_json())
    assert restored.nodes["household_income"].notes == "Reference metadata"
    assert restored.edges[0].relation_class == RelationClass.BEHAVIORAL
    assert restored.edges[0].sign == Sign.POSITIVE
    assert restored.edges[0].relation_type == "liquidity"
    assert restored.edges[0].direction == "source_to_target"

    assert Sign("positive") == Sign.POSITIVE
    string_edge = Edge(
        edge_id="string_enum_edge",
        source="household_income",
        target="household_consumption",
        relation_class="behavioral",
        sign="positive",
    )
    assert string_edge.relation_class == RelationClass.BEHAVIORAL
    assert string_edge.sign == Sign.POSITIVE
