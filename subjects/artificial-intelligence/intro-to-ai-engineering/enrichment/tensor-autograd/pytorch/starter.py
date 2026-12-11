"""Learner-owned starter for the first PyTorch tensor/autograd exercise.

Do not import or copy a reference solution. Implement the two functions below
yourself after writing down the predictions requested in README.md.
"""

from __future__ import annotations

import torch


def tensor_operations() -> dict[str, torch.Tensor]:
    """Return the tensor experiment described in the exercise README.

    Required inputs:

    - x: float32 tensor with values [[0, 1, 2], [3, 4, 5]]
    - w: float32 tensor with values [[1, 0, 2], [-1, 2, 0]]
    - bias: float32 tensor with values [1, 2, 3]

    Return a dictionary with exactly these keys:

    - "x": x
    - "w": w
    - "bias": bias
    - "elementwise": x * w + bias
    - "matrix": x @ w.T
    """
    raise NotImplementedError("learner-owned: implement tensor_operations")


def scalar_autograd() -> dict[str, float]:
    """Return the scalar autograd experiment described in the exercise README.

    Use float32 scalar tensors w=1.5, x=2.0, and b=-0.25. Enable gradient
    tracking for w and b, evaluate y = sin(w*x) + b**2, run backward, and
    return exactly these keys:

    - "y": the scalar value of y as a Python float
    - "dy_dw": the scalar gradient on w as a Python float
    - "dy_db": the scalar gradient on b as a Python float
    """
    raise NotImplementedError("learner-owned: implement scalar_autograd")


def weight_loss(weight: float) -> tuple[float, float]:
    """Return squared loss and its derivative with respect to weight on CPU.

    Use one input (2.0), one target (3.0) and prediction = weight * input.
    Return two Python floats after computing the derivative with autograd.
    """
    raise NotImplementedError("learner-owned: implement weight_loss")
