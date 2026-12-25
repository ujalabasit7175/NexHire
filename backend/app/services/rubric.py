from decimal import Decimal

DEFAULT_CRITERIA = [
    {"criterion_name": "Skills match", "description": "Coverage of required and preferred skills", "weight": 40, "sort_order": 1},
    {"criterion_name": "Relevant experience", "description": "Years and relevance of professional experience", "weight": 40, "sort_order": 2},
    {"criterion_name": "Projects and achievements", "description": "Evidence of delivered projects and outcomes", "weight": 20, "sort_order": 3},
]


def weights_error(criteria) -> str | None:
    """criteria: objects/dicts with weight and is_active. Active weights must total exactly 100."""
    total = Decimal("0")
    active = 0
    for c in criteria:
        get = c.get if isinstance(c, dict) else lambda k, d=None, c=c: getattr(c, k, d)
        if get("is_active", True):
            total += Decimal(str(get("weight")))
            active += 1
    if active == 0:
        return "At least one active scoring criterion is required."
    if abs(total - 100) > Decimal("0.01"):
        return f"Active scoring weights must total 100 (currently {total})."
    return None
