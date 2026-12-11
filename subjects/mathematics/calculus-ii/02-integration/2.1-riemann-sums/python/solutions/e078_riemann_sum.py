from collections.abc import Callable, Iterable

INVALID_COUNT = "n must be a positive integer"
INVALID_INDEX = "index must identify a subinterval"


def sigma_sum(terms: Iterable[float]) -> float:
    return sum(terms)


def evaluate_function(function: Callable[[float], float], x: float) -> float:
    return function(x)


def partition_width(a: float, b: float, n: int) -> float:
    if isinstance(n, bool):
        raise ValueError(INVALID_COUNT)
    if not isinstance(n, int):
        raise ValueError(INVALID_COUNT)
    if n <= 0:
        raise ValueError(INVALID_COUNT)
    return (b - a) / n


def partition_points(a: float, b: float, n: int) -> tuple[float, ...]:
    width = partition_width(a, b, n)
    return tuple(a + i * width for i in range(n)) + (b,)


def _validate_index(index: int, n: int) -> None:
    if isinstance(index, bool):
        raise IndexError(INVALID_INDEX)
    if not isinstance(index, int):
        raise IndexError(INVALID_INDEX)
    if not 0 <= index < n:
        raise IndexError(INVALID_INDEX)


def sample_point(
    interval: tuple[float, float], n: int, index: int, method: str
) -> float:
    a, b = interval
    width = partition_width(a, b, n)
    _validate_index(index, n)
    # Translate the zero-based rectangle index into horizontal interval units.
    left = a + index * width
    right = b if index == n - 1 else a + (index + 1) * width
    if method == "left":
        return left
    if method == "right":
        return right
    if method == "midpoint":
        # Halving before addition avoids overflow for large finite endpoints.
        return left / 2 + right / 2
    raise ValueError("method must be 'left', 'right', or 'midpoint'")


def rectangle_area(
    function: Callable[[float], float],
    left: float,
    right: float,
    sample: float,
) -> float:
    return evaluate_function(function, sample) * (right - left)


def riemann_sum(
    function: Callable[[float], float],
    interval: tuple[float, float],
    n: int,
    method: str,
) -> float:
    a, b = interval
    points = partition_points(a, b, n)
    return sigma_sum(
        rectangle_area(
            function,
            points[i],
            points[i + 1],
            sample_point(interval, n, i, method),
        )
        for i in range(n)
    )
