from fractions import Fraction
import json
from pathlib import Path

import pytest

from ebbifold.labs.riemann import calculate_riemann_sum

REPO_ROOT = Path(__file__).resolve().parents[2]


@pytest.mark.parametrize(
    ("method", "samples", "areas", "estimate"),
    [
        ("left", [Fraction(0), Fraction(1, 2)], [Fraction(0), Fraction(1, 8)], Fraction(1, 8)),
        ("right", [Fraction(1, 2), Fraction(1)], [Fraction(1, 8), Fraction(1, 2)], Fraction(5, 8)),
        ("midpoint", [Fraction(1, 4), Fraction(3, 4)], [Fraction(1, 32), Fraction(9, 32)], Fraction(5, 16)),
    ],
)
def test_square_sum_geometry_matches_exact_fixture(method, samples, areas, estimate):
    # Individual samples and areas catch geometry errors that cancel in a sum.
    result = calculate_riemann_sum("square", (0, 1), 2, method)

    assert [rectangle.sample_point for rectangle in result.rectangles] == samples
    assert [rectangle.area for rectangle in result.rectangles] == areas
    assert [rectangle.width for rectangle in result.rectangles] == [Fraction(1, 2)] * 2
    assert result.estimate == estimate
    assert result.exact_area == Fraction(1, 3)
    assert result.signed_error == estimate - Fraction(1, 3)
    assert result.absolute_error == abs(result.signed_error)


@pytest.mark.parametrize("function_id", ["square", "decreasing-line"])
@pytest.mark.parametrize("method", ["left", "right", "midpoint"])
def test_riemann_error_converges_for_both_pilot_functions(function_id, method):
    errors = [
        calculate_riemann_sum(function_id, (0, 1), count, method).absolute_error
        for count in (4, 8, 16, 32)
    ]

    assert all(next_error <= error for error, next_error in zip(errors, errors[1:]))
    assert errors[0] == 0 or errors[-1] < errors[0]


def test_decreasing_function_sampling_has_expected_under_and_over_estimates():
    left = calculate_riemann_sum("decreasing-line", (0, 1), 4, "left")
    right = calculate_riemann_sum("decreasing-line", (0, 1), 4, "right")

    assert left.estimate > left.exact_area
    assert right.estimate < right.exact_area
    assert left.exact_area == Fraction(1, 2)


@pytest.mark.parametrize(
    ("kwargs", "message"),
    [
        ({"partition_count": 0}, "partition_count"),
        ({"partition_count": 101}, "partition_count"),
        ({"partition_count": 1.5}, "partition_count"),
        ({"interval": (2, 1)}, "start"),
        ({"interval": (float("nan"), 1)}, "finite"),
        ({"method": "trapezoid"}, "sampling method"),
        ({"function_id": "unknown"}, "unknown function"),
        ({"function_id": []}, "unknown function"),
    ],
)
def test_riemann_parameters_are_validated(kwargs, message):
    parameters = {
        "function_id": "square",
        "interval": (0, 1),
        "partition_count": 4,
        "method": "left",
    }
    parameters.update(kwargs)

    with pytest.raises(ValueError, match=message):
        calculate_riemann_sum(**parameters)


def test_lesson_spec_declares_canonical_lab_fields_and_matches_view():
    spec = json.loads((REPO_ROOT / "subjects/mathematics/calculus-ii/02-integration/2.1-riemann-sums/lesson.json").read_text())
    view = (REPO_ROOT / "python/src/ebbifold/labs/riemann_app.py").read_text(encoding="utf-8")

    assert spec["id"] == "lab:e078:2.1:riemann-sums-python"
    assert spec["competencyIds"] == ["competency:e078:2.1:riemann-sums"]
    assert "RiemannLab" in view
    assert all(key in spec for key in ("equations", "parameters", "datasets", "narration_cues"))
    assert spec["parameters"]["partition_count"] == {"minimum": 1, "maximum": 100, "default": 4}


def test_desktop_chart_exports_svg():
    from ebbifold.labs.riemann_svg import chart_svg

    result = calculate_riemann_sum("square", (0, 1), 4, "left")
    svg = chart_svg(result, 0)
    assert svg.startswith("<svg ")
    assert svg.count("<rect ") == 5
    assert "<polyline " in svg
