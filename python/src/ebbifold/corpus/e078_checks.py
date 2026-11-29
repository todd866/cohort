"""Exact reference calculations for the original E078 v1 exercises.

These fixtures compute from each exercise's givens, independently of its keyed
answers. Riemann estimates also use the lab implementation where it has the
same function, giving a second computation to check against.
"""

from fractions import Fraction as F
from math import comb

from ebbifold.labs.riemann import calculate_riemann_sum


def _expand_square():
    # Binomial theorem, in descending powers.
    return tuple(comb(2, k) * 3 ** (2 - k) * (-2) ** k for k in range(3))


def _sigma_pattern():
    terms = (11, 15, 19, 23)
    slope = (terms[-1] - terms[0]) // 3
    return slope, terms[0] - 2 * slope, len(terms) * (terms[0] + terms[-1]) // 2


def _sum_product_trap():
    pairs = [(k + 1, 2 * k) for k in range(1, 4)]
    a, b = zip(*pairs)
    return sum(a) + 4 * len(a), sum(x * y for x, y in pairs), sum(a) * sum(b)


def _partition():
    points = [F(8 + 3 * i, 4) for i in range(5)]
    return points[1] - points[0], points[2], (points[2] + points[3]) / 2


def _radian_rectangle():
    # Angles here are measured in multiples of pi, which cancels in f.
    start, end = F(1, 6), F(1, 2)
    width = (end - start) / 2
    return width, end, width * end


def _decreasing_bounds():
    left = calculate_riemann_sum("decreasing-line", (F(1, 4), F(3, 4)), 2, "left")
    right = calculate_riemann_sum("decreasing-line", (F(1, 4), F(3, 4)), 2, "right")
    return right.estimate, left.estimate


def _riemann_methods():
    return tuple(
        calculate_riemann_sum("square", (1, 2), 2, method).estimate
        for method in ("left", "right", "midpoint")
    )


def _transfer():
    # Midpoint rule for a quadratic: M - integral = -f''(b-a) dx^2 / 24.
    dx = F(1, 3)
    exact = (6 * 2 - F(2**3, 3)) - (6 - F(1, 3))
    error = 2 * dx**2 / 24
    upper = dx * sum(6 - (1 + j * dx) ** 2 for j in range(3))
    return 2 - dx / 2, upper, exact + error, error


def _area_between_curves():
    # Simpson's rule is exact for the quadratic gap.
    heights = [4 * x + 2 - (x**2 + 1) for x in (1, 2, 3)]
    return (F(2, 6) * (heights[0] + 4 * heights[1] + heights[2]),)


def _separable_ivp():
    # Simpson's exact quadratic integral of the logarithmic derivative y'/y.
    return (F(1, 6) * sum(w * 3 * t**2 for w, t in zip((1, 4, 1), (1, F(3, 2), 2))),)


def _geometric_expansion():
    # Match coefficients in (1 + 2x) S(x) = 3.
    coefficients = [3]
    for _ in range(2):
        coefficients.append(-2 * coefficients[-1])
    ratio = F(coefficients[1], coefficients[0])
    return *coefficients, abs(1 / ratio)


def _polar_sector():
    disk_fraction = (F(5, 9) - F(1, 9)) / 2
    return (3**2 * disk_fraction,)


CHECKS = {
    "expand-square": _expand_square,
    "sigma-pattern": _sigma_pattern,
    "sum-product-trap": _sum_product_trap,
    "substitute-fraction": lambda: (2 - (F(3, 2) - 1) ** 2,),
    "index-and-coordinate": _partition,
    "radian-rectangle": _radian_rectangle,
    "decreasing-bounds": _decreasing_bounds,
    "riemann-methods": _riemann_methods,
    "transfer": _transfer,
    "area-between-curves": _area_between_curves,
    "separable-ivp": _separable_ivp,
    "geometric-expansion": _geometric_expansion,
    "polar-sector": _polar_sector,
}
