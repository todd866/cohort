"""A tiny alert model for a learner's own implementation."""


def score(features: tuple[float, ...], weights: tuple[float, ...], bias: float) -> float:
    """Return a signed weighted score. Raise ValueError for unequal lengths."""
    raise NotImplementedError


def alert(value: float, threshold: float) -> bool:
    """Return whether the dimensionless score reaches the inclusive threshold."""
    raise NotImplementedError
