from enum import StrEnum


class Confidence(StrEnum):
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"


class Sign(StrEnum):
    POSITIVE = "positive"
    NEGATIVE = "negative"
    NONLINEAR = "nonlinear"
    STATE_DEPENDENT = "state_dependent"


class RelationClass(StrEnum):
    IDENTITY = "identity"
    BEHAVIORAL = "behavioral"
    POLICY_RULE = "policy_rule"
    PROXY = "proxy"
    HYPOTHESIS = "hypothesis"
