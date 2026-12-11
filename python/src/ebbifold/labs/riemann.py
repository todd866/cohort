"""Exact equal-width Riemann sums for the E078 §2.1 pilot functions."""

from __future__ import annotations

from dataclasses import dataclass
from fractions import Fraction
import math
from typing import Callable, Literal

FunctionId = Literal["square", "decreasing-line"]
Method = Literal["left", "right", "midpoint"]
MAX_PARTITIONS = 100


@dataclass(frozen=True)
class Rectangle:
    index: int
    left: Fraction
    right: Fraction
    width: Fraction
    sample_point: Fraction
    height: Fraction
    area: Fraction


@dataclass(frozen=True)
class RiemannResult:
    function_id: FunctionId
    method: Method
    start: Fraction
    end: Fraction
    partition_count: int
    rectangles: tuple[Rectangle, ...]
    estimate: Fraction
    exact_area: Fraction
    signed_error: Fraction
    absolute_error: Fraction


def _fraction(value: int | float | Fraction, name: str) -> Fraction:
    if isinstance(value, bool) or not isinstance(value, (int, float, Fraction)):
        raise ValueError(f"{name} must be a finite number")
    if isinstance(value, float) and not math.isfinite(value):
        raise ValueError(f"{name} must be a finite number")
    return value if isinstance(value, Fraction) else Fraction(str(value))


def _square(x: Fraction) -> Fraction:
    return x * x


def _decreasing_line(x: Fraction) -> Fraction:
    return 1 - x


def _square_integral(start: Fraction, end: Fraction) -> Fraction:
    return (end**3 - start**3) / 3


def _line_integral(start: Fraction, end: Fraction) -> Fraction:
    return (end - start) - (end**2 - start**2) / 2


_FUNCTIONS: dict[
    FunctionId, tuple[Callable[[Fraction], Fraction], Callable[[Fraction, Fraction], Fraction]]
] = {
    "square": (_square, _square_integral),
    "decreasing-line": (_decreasing_line, _line_integral),
}


def evaluate_function(function_id: FunctionId, x: Fraction) -> Fraction:
    """Evaluate a registered function for the desktop and SVG renderers."""
    return _FUNCTIONS[function_id][0](x)


def _validate_inputs(function_id, interval, partition_count, method):
    if not isinstance(function_id, str) or function_id not in _FUNCTIONS:
        raise ValueError(f"unknown function: {function_id}")
    if method not in ("left", "right", "midpoint"):
        raise ValueError(f"unknown sampling method: {method}")
    _validate_count(partition_count)
    return _validate_interval(interval)


def _validate_count(partition_count):
    if isinstance(partition_count, bool) or not isinstance(partition_count, int):
        raise ValueError("partition_count must be an integer")
    if not 1 <= partition_count <= MAX_PARTITIONS:
        raise ValueError(f"partition_count must be between 1 and {MAX_PARTITIONS}")



def _validate_interval(interval):
    start, end = interval
    left_bound = _fraction(start, "start")
    right_bound = _fraction(end, "end")
    if left_bound >= right_bound:
        raise ValueError("start must be less than end")

    return left_bound, right_bound


def _rectangles(function, bounds, partition_count, method):
    left_bound, right_bound = bounds
    width = (right_bound - left_bound) / partition_count
    rectangles = []
    for index in range(partition_count):
        # The index counts rectangles. A coordinate includes the interval origin
        # and scales each step by the horizontal width.
        left = left_bound + index * width
        right = left + width
        if method == "left":
            sample_point = left
        elif method == "right":
            sample_point = right
        else:
            sample_point = (left + right) / 2
        height = function(sample_point)
        rectangles.append(
            Rectangle(
                index=index,
                left=left,
                right=right,
                width=width,
                sample_point=sample_point,
                height=height,
                area=width * height,
            )
        )

    return rectangles


def calculate_riemann_sum(
    function_id: FunctionId,
    interval: tuple[int | float | Fraction, int | float | Fraction],
    partition_count: int,
    method: Method,
) -> RiemannResult:
    """Calculate all rectangle geometry and exact errors using rational arithmetic."""
    left_bound, right_bound = _validate_inputs(function_id, interval, partition_count, method)
    function, integral = _FUNCTIONS[function_id]
    rectangles = _rectangles(function, (left_bound, right_bound), partition_count, method)

    # Keep rational areas through subtraction so display rounding cannot
    # change the sign of a small error.
    estimate = sum((rectangle.area for rectangle in rectangles), Fraction(0))
    exact_area = integral(left_bound, right_bound)
    signed_error = estimate - exact_area
    return RiemannResult(
        function_id=function_id,
        method=method,
        start=left_bound,
        end=right_bound,
        partition_count=partition_count,
        rectangles=tuple(rectangles),
        estimate=estimate,
        exact_area=exact_area,
        signed_error=signed_error,
        absolute_error=abs(signed_error),
    )
