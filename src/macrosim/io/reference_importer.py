from __future__ import annotations

import re
from pathlib import Path
from typing import Any

import pandas as pd

from macrosim.domain.enums import Confidence, RelationClass, Sign
from macrosim.domain.graph import Edge, MacroGraph, Node


_IDENTITY_RELATION_TYPES = {"accounting_identity"}
_POLICY_RELATION_TYPES = {"policy_constraint", "policy_response", "policy_target"}
_PROXY_RELATION_TYPES = {"proxy_indicator"}
_BEHAVIORAL_RELATION_TYPES = {
    "asset_market",
    "consumption",
    "fiscal_expenditure",
    "fiscal_revenue",
    "industry_chain",
    "liquidity",
    "policy_operation",
    "price_adjustment",
    "price_profit_inventory",
    "price_transmission",
}


def load_reference_graph(
    nodes_csv: str | Path,
    edges_csv: str | Path,
    version: str,
) -> MacroGraph:
    nodes_df = pd.read_csv(nodes_csv, encoding="utf-8-sig").fillna("")
    edges_df = pd.read_csv(edges_csv, encoding="utf-8-sig").fillna("")

    nodes = {
        row["id"]: _node_from_row(row)
        for _, row in nodes_df.iterrows()
        if _text(row.get("id"))
    }
    edges = [
        _edge_from_row(row)
        for _, row in edges_df.iterrows()
        if _text(row.get("edge_id"))
    ]
    return MacroGraph(nodes=nodes, edges=edges, version=version)


def parse_lag_distribution(lag_periods: Any) -> dict[str, float]:
    raw_lag = _text(lag_periods).upper()
    if not raw_lag:
        return {"0Q": 1.0}

    range_match = re.fullmatch(r"(\d+)\s*-\s*(\d+)\s*([QM])", raw_lag)
    if range_match:
        start = int(range_match.group(1))
        end = int(range_match.group(2))
        unit = range_match.group(3)
        if end < start:
            start, end = end, start

        periods = list(range(start, end + 1))
        period_weight = 1.0 / len(periods)
        distribution: dict[str, float] = {}
        for period in periods:
            key = _normalize_lag_period(period, unit)
            distribution[key] = distribution.get(key, 0.0) + period_weight
        return _round_distribution(distribution)

    single_match = re.fullmatch(r"(\d+)\s*([QM]?)", raw_lag)
    if single_match:
        unit = single_match.group(2) or "Q"
        return {_normalize_lag_period(int(single_match.group(1)), unit): 1.0}

    return {"0Q": 1.0}


def _node_from_row(row: pd.Series) -> Node:
    return Node(
        node_id=_text(row.get("id")),
        name_zh=_text(row.get("name_zh")),
        category=_text(row.get("category")),
        sub_category=_optional_text(row.get("sub_category")),
        node_class=_text(row.get("node_type")),
        frequency=_optional_text(row.get("frequency")),
        unit=_optional_text(row.get("unit")),
        observable=_parse_observable(row.get("observable")),
        weight_or_share=_optional_text(row.get("weight_or_share")),
        source_hint=_optional_text(row.get("source_hint")),
        description=_optional_text(row.get("description")),
        notes=_optional_text(row.get("notes")),
        confidence=_parse_confidence(row.get("confidence")),
    )


def _edge_from_row(row: pd.Series) -> Edge:
    relation_type = _text(row.get("relation_type"))
    confidence = _parse_confidence(row.get("confidence"))
    weight_raw = _optional_text(row.get("weight"))
    return Edge(
        edge_id=_text(row.get("edge_id")),
        source=_text(row.get("source")),
        target=_text(row.get("target")),
        relation_class=_relation_class(relation_type, confidence),
        relation_type=_optional_text(relation_type),
        direction=_optional_text(row.get("direction")),
        frequency=_optional_text(row.get("frequency")),
        extraction_basis=_optional_text(row.get("extraction_basis")),
        sign=_parse_sign(row.get("sign")),
        channel=_optional_text(row.get("channel")),
        weight_raw=weight_raw,
        strength=_parse_weight(weight_raw),
        lag_distribution=parse_lag_distribution(row.get("lag_periods")),
        confidence=confidence,
        formula=_optional_text(row.get("formula")),
        note=_optional_text(row.get("note")),
    )


def _relation_class(relation_type: str, confidence: Confidence) -> RelationClass:
    if confidence == Confidence.LOW:
        return RelationClass.HYPOTHESIS
    relation_type = relation_type.lower()
    if relation_type in _IDENTITY_RELATION_TYPES:
        return RelationClass.IDENTITY
    if relation_type in _POLICY_RELATION_TYPES:
        return RelationClass.POLICY_RULE
    if relation_type in _PROXY_RELATION_TYPES:
        return RelationClass.PROXY
    if relation_type in _BEHAVIORAL_RELATION_TYPES:
        return RelationClass.BEHAVIORAL
    return RelationClass.HYPOTHESIS


def _parse_confidence(value: Any) -> Confidence:
    try:
        return Confidence(_text(value).lower())
    except ValueError:
        return Confidence.MEDIUM


def _parse_sign(value: Any) -> Sign:
    try:
        return Sign(_text(value).lower())
    except ValueError:
        return Sign.POSITIVE


def _parse_weight(value: Any) -> float:
    raw_weight = _text(value)
    if not raw_weight:
        return 1.0
    if raw_weight.endswith("%"):
        try:
            return float(raw_weight[:-1]) / 100
        except ValueError:
            return 0.0
    try:
        return float(raw_weight)
    except ValueError:
        return 0.0


def _parse_observable(value: Any) -> bool:
    return _text(value).strip().upper() in {"Y", "YES", "TRUE", "1"}


def _normalize_lag_period(period: int, unit: str) -> str:
    if unit == "M":
        period = 0 if period == 0 else (period + 2) // 3
    return f"{period}Q"


def _round_distribution(distribution: dict[str, float]) -> dict[str, float]:
    rounded: dict[str, float] = {}
    items = list(distribution.items())
    for index, (key, value) in enumerate(items):
        if index == len(items) - 1:
            rounded[key] = round(1.0 - sum(rounded.values()), 10)
        else:
            rounded[key] = round(value, 10)
    return rounded


def _optional_text(value: Any) -> str | None:
    text = _text(value)
    return text or None


def _text(value: Any) -> str:
    if value is None:
        return ""
    return str(value).strip()
