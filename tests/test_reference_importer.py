from macrosim.domain.enums import Confidence, RelationClass, Sign
from macrosim.domain.graph import Edge, MacroGraph, Node
from macrosim.io.reference_importer import load_reference_graph, parse_lag_distribution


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


def test_importer_parses_percentage_weights_and_unknown_relation_types(tmp_path):
    nodes_csv = tmp_path / "nodes.csv"
    edges_csv = tmp_path / "edges.csv"
    nodes_csv.write_text(
        "\n".join(
            [
                "id,name_zh,category,sub_category,node_type,frequency,unit,weight_or_share,source_hint,observable,description,confidence,notes",
                "source,来源,category,,flow,quarterly,CNY,,,Y,,high,",
                "target,目标,category,,flow,quarterly,CNY,,,Y,,high,",
            ]
        ),
        encoding="utf-8",
    )
    edges_csv.write_text(
        "\n".join(
            [
                "edge_id,source,target,relation_type,channel,sign,direction,lag_periods,weight,formula,frequency,confidence,extraction_basis,note",
                "E1,source,target,unknown_channel,,positive,source_to_target,0Q,95%,,,high,manual,",
                "E2,source,target,proxy_indicator,,positive,source_to_target,0Q,5%,,,high,manual,",
                "E3,source,target,accounting_identity,,positive,source_to_target,0Q,50%,,,high,manual,",
            ]
        ),
        encoding="utf-8",
    )

    graph = load_reference_graph(nodes_csv, edges_csv, "percentage_v1")

    assert [edge.strength for edge in graph.edges] == [0.95, 0.05, 0.5]
    assert graph.edges[0].relation_class == RelationClass.HYPOTHESIS
    assert graph.edges[1].relation_class == RelationClass.PROXY
    assert graph.edges[2].relation_class == RelationClass.IDENTITY


def test_importer_preserves_compound_weight_without_strength_fallback(tmp_path):
    nodes_csv = tmp_path / "nodes.csv"
    edges_csv = tmp_path / "edges.csv"
    nodes_csv.write_text(
        "\n".join(
            [
                "id,name_zh,category,sub_category,node_type,frequency,unit,weight_or_share,source_hint,observable,description,confidence,notes",
                "source,来源,category,,flow,quarterly,CNY,,,Y,,high,",
                "target,目标,category,,flow,quarterly,CNY,,,Y,,high,",
            ]
        ),
        encoding="utf-8",
    )
    edges_csv.write_text(
        "\n".join(
            [
                "edge_id,source,target,relation_type,channel,sign,direction,lag_periods,weight,formula,frequency,confidence,extraction_basis,note",
                "E1,source,target,industry_chain,,positive,source_to_target,0Q,35.5/53.7%,,,medium,manual,",
            ]
        ),
        encoding="utf-8",
    )

    graph = load_reference_graph(nodes_csv, edges_csv, "compound_weight_v1")

    assert graph.edges[0].weight_raw == "35.5/53.7%"
    assert graph.edges[0].strength == 0.0


def test_full_reference_graph_imports_e0136_compound_weight_safely():
    graph = load_reference_graph(
        "reference/macro_nodes.csv",
        "reference/macro_edges.csv",
        "reference_v1",
    )

    edge = next(edge for edge in graph.edges if edge.edge_id == "E0136")

    assert edge.weight_raw == "35.5/53.7%"
    assert edge.strength == 0.0


def test_parse_lag_distribution_converts_month_ranges_to_quarter_buckets():
    assert parse_lag_distribution("0-3M") == {"0Q": 0.25, "1Q": 0.75}
    assert parse_lag_distribution("3-12M") == {
        "1Q": 0.1,
        "2Q": 0.3,
        "3Q": 0.3,
        "4Q": 0.3,
    }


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
