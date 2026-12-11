from __future__ import annotations

import ast
import importlib.util
from pathlib import Path
from types import SimpleNamespace

import pytest
import torch

from checks import check_scalar_autograd, check_tensor_operations, run_all_checks

LAB_ROOT = Path(__file__).resolve().parents[1]
STARTER_PATH = LAB_ROOT / "starter.py"


def _load_starter():
    spec = importlib.util.spec_from_file_location("tensor_autograd_starter", STARTER_PATH)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


starter = _load_starter()


def _run_or_skip(function):
    try:
        return function()
    except NotImplementedError:
        pytest.skip("implement this protected exercise function in starter.py")


def test_starter_does_not_import_reference_solutions():
    tree = ast.parse(STARTER_PATH.read_text(encoding="utf-8"))
    imported = []
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            imported.extend(alias.name for alias in node.names)
        elif isinstance(node, ast.ImportFrom):
            imported.append(node.module or "")
    assert not any("solution" in module for module in imported)


def test_tensor_operations():
    def attempt():
        check_tensor_operations(starter)

    _run_or_skip(attempt)


def test_scalar_autograd():
    def attempt():
        check_scalar_autograd(starter)

    _run_or_skip(attempt)


def test_checker_detects_incorrect_tensor_results():
    wrong = SimpleNamespace(
        tensor_operations=lambda: {
            "x": torch.zeros((2, 3), dtype=torch.float32),
            "w": torch.zeros((2, 3), dtype=torch.float32),
            "bias": torch.zeros(3, dtype=torch.float32),
            "elementwise": torch.zeros((2, 3), dtype=torch.float32),
            "matrix": torch.zeros((2, 2), dtype=torch.float32),
        }
    )
    with pytest.raises(AssertionError):
        check_tensor_operations(wrong)


def test_checker_detects_incorrect_autograd_results():
    wrong = SimpleNamespace(
        scalar_autograd=lambda: {"y": 0.0, "dy_dw": 0.0, "dy_db": 0.0}
    )
    with pytest.raises(AssertionError):
        check_scalar_autograd(wrong)


def test_combined_checker_requires_both_parts():
    incomplete = SimpleNamespace(
        tensor_operations=starter.tensor_operations,
        scalar_autograd=lambda: {"y": 0.0, "dy_dw": 0.0, "dy_db": 0.0},
    )
    with pytest.raises((AssertionError, NotImplementedError)):
        run_all_checks(incomplete)


@pytest.mark.parametrize(
    ("weight", "expected_loss", "expected_gradient"),
    [(1.0, 1.0, -4.0), (1.25, 0.25, -2.0), (1.5, 0.0, 0.0), (2.0, 1.0, 4.0)],
)
def test_weight_loss(weight, expected_loss, expected_gradient):
    try:
        loss, gradient = starter.weight_loss(weight)
    except NotImplementedError:
        pytest.skip("implement weight_loss in starter.py")
    assert isinstance(loss, float) and isinstance(gradient, float)
    assert loss == pytest.approx(expected_loss, abs=1e-6)
    assert gradient == pytest.approx(expected_gradient, abs=1e-6)
