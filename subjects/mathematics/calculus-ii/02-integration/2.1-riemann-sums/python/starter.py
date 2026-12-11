"""Learner-owned Riemann contracts. Start with README.md in this directory."""

from collections.abc import Callable, Iterable


def sigma_sum(terms: Iterable[float]) -> float:
    """Return the total of the numbers in terms. An empty iterable has total zero."""
    raise NotImplementedError


def evaluate_function(function: Callable[[float], float], x: float) -> float:
    """Call function at the supplied x-coordinate and return its numeric value."""
    raise NotImplementedError


def partition_width(a: float, b: float, n: int) -> float:
    """Return one subinterval width on [a, b]. A nonpositive, Boolean or non-integer
    n raises ValueError.
    """
    raise NotImplementedError


def partition_points(a: float, b: float, n: int) -> tuple[float, ...]:
    """Return n + 1 boundaries as a tuple starting at a and ending at b. The count
    follows partition_width.
    """
    raise NotImplementedError


def sample_point(
    interval: tuple[float, float], n: int, index: int, method: str
) -> float:
    """Return the left, right or midpoint coordinate of rectangle index. Indices
    start at zero. A bad index raises IndexError and an unknown method raises
    ValueError. The count follows partition_width.
    """
    raise NotImplementedError


def rectangle_area(
    function: Callable[[float], float],
    left: float,
    right: float,
    sample: float,
) -> float:
    """Return the signed area from left to right using function evaluated at sample.
    The sample is a coordinate in the same units as the two bounds.
    """
    raise NotImplementedError


def riemann_sum(
    function: Callable[[float], float],
    interval: tuple[float, float],
    n: int,
    method: str,
) -> float:
    """Return a signed estimate across interval. Use one sample per rectangle with
    the count and method contracts above.
    """
    raise NotImplementedError
