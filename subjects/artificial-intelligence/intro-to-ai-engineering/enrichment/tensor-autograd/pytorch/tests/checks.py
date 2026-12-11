"""Reusable verification checks for the tensor/autograd exercise."""

from __future__ import annotations

import math

import torch


def check_tensor_operations(module) -> None:
    result = module.tensor_operations()
    assert set(result) == {"x", "w", "bias", "elementwise", "matrix"}

    expected_x = torch.tensor([[0.0, 1.0, 2.0], [3.0, 4.0, 5.0]])
    expected_w = torch.tensor([[1.0, 0.0, 2.0], [-1.0, 2.0, 0.0]])
    expected_bias = torch.tensor([1.0, 2.0, 3.0])
    expected_elementwise = torch.tensor([[1.0, 2.0, 7.0], [-2.0, 10.0, 3.0]])
    expected_matrix = torch.tensor([[4.0, 2.0], [13.0, 5.0]])

    # Elementwise broadcasting keeps the input shape; the matrix product has a distinct shape.
    for key, expected in {
        "x": expected_x,
        "w": expected_w,
        "bias": expected_bias,
        "elementwise": expected_elementwise,
        "matrix": expected_matrix,
    }.items():
        actual = result[key]
        assert isinstance(actual, torch.Tensor), f"{key} is not a torch.Tensor"
        assert actual.dtype == torch.float32, f"{key} dtype was {actual.dtype}"
        assert actual.device.type == "cpu", f"{key} should remain CPU-first"
        torch.testing.assert_close(actual, expected, rtol=1e-5, atol=1e-6)

    assert result["elementwise"].shape == (2, 3)
    assert result["matrix"].shape == (2, 2)


def check_scalar_autograd(module) -> None:
    result = module.scalar_autograd()
    assert set(result) == {"y", "dy_dw", "dy_db"}

    angle = 3.0
    expected_y = math.sin(angle) + (-0.25) ** 2
    expected_dy_dw = math.cos(angle) * 2.0
    expected_dy_db = -0.5

    for key, expected in {
        "y": expected_y,
        "dy_dw": expected_dy_dw,
        "dy_db": expected_dy_db,
    }.items():
        actual = result[key]
        assert isinstance(actual, float), f"{key} should be a Python float"
        assert math.isclose(actual, expected, rel_tol=2e-5, abs_tol=2e-6), (
            f"{key}: expected approximately {expected}, got {actual}"
        )


def run_all_checks(module) -> None:
    check_tensor_operations(module)
    check_scalar_autograd(module)
