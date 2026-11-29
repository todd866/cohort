from collections.abc import Callable, Iterable


def sigma_sum(terms: Iterable[float]) -> float:
    raise NotImplementedError


def evaluate_function(function: Callable[[float], float], x: float) -> float:
    raise NotImplementedError


def partition_width(a: float, b: float, n: int) -> float:
    raise NotImplementedError


def partition_points(a: float, b: float, n: int) -> tuple[float, ...]:
    raise NotImplementedError


def sample_point(
    interval: tuple[float, float], n: int, index: int, method: str
) -> float:
    raise NotImplementedError


def rectangle_area(
    function: Callable[[float], float],
    left: float,
    right: float,
    sample: float,
) -> float:
    raise NotImplementedError


def riemann_sum(
    function: Callable[[float], float],
    interval: tuple[float, float],
    n: int,
    method: str,
) -> float:
    raise NotImplementedError
