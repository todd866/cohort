"""Learner-owned CUDA vector-addition starter.

CPU reference and launch plumbing are scaffolding. The CUDA kernel body is a
protected exercise: implement it yourself after predicting the thread mapping.
"""

from __future__ import annotations

from functools import lru_cache

import numpy as np


def vector_add_cpu_reference(a, b) -> np.ndarray:
    """Return the CPU reference result for one-dimensional vector addition."""
    left = np.asarray(a)
    right = np.asarray(b)
    if left.ndim != 1 or right.ndim != 1:
        raise ValueError("vector addition expects one-dimensional inputs")
    if left.shape != right.shape:
        raise ValueError("input vectors must have the same shape")
    return left + right


# Add a module-level import of numba.cuda when implementing the kernel so
# device intrinsics are available in its global namespace during compilation.
def vector_add_kernel(a, b, out) -> None:
    """Learner-owned CUDA kernel body.

    Implement the one-dimensional global thread mapping, bounds check, and
    elementwise addition described in README.md. This function is compiled
    with Numba-CUDA by `launch_vector_add` when GPU execution is available.
    """
    raise NotImplementedError("learner-owned: implement vector_add_kernel")


@lru_cache(maxsize=8)
def _compile_kernel(kernel):
    from numba import cuda

    return cuda.jit(kernel)


def _validated_float32_vectors(a, b) -> tuple[np.ndarray, np.ndarray]:
    left = np.asarray(a, dtype=np.float32)
    right = np.asarray(b, dtype=np.float32)
    if left.ndim != 1 or right.ndim != 1:
        raise ValueError("vector addition expects one-dimensional inputs")
    if left.shape != right.shape:
        raise ValueError("input vectors must have the same shape")
    return left, right


def _available_cuda():
    from numba import cuda

    if not cuda.is_available():
        raise RuntimeError("CUDA device unavailable; GPU execution was not validated")
    return cuda


def _execute_on_gpu(cuda, left, right, block_size: int) -> np.ndarray:
    # Copy operands once per launch. A transfer-inclusive timer also measures the copy back.
    device_left = cuda.to_device(left)
    device_right = cuda.to_device(right)
    device_out = cuda.device_array(left.size, dtype=np.float32)
    # Round up to cover a final partial block. The learner kernel handles its extra threads.
    blocks = (left.size + block_size - 1) // block_size
    kernel = _compile_kernel(vector_add_kernel)
    kernel[blocks, block_size](device_left, device_right, device_out)
    cuda.synchronize()
    return device_out.copy_to_host()


def launch_vector_add(a, b, *, block_size: int = 128) -> np.ndarray:
    """Launch the learner kernel and return the copied-back output.

    This helper is measurement/execution plumbing, not the protected kernel.
    It uses float32 device arrays so dtype behavior is explicit and consistent.
    """
    if block_size < 1:
        raise ValueError("block_size must be positive")
    left, right = _validated_float32_vectors(a, b)
    if left.size == 0:
        return np.empty(0, dtype=np.float32)
    return _execute_on_gpu(_available_cuda(), left, right, block_size)


def assert_vector_add_close(actual, expected) -> None:
    """Assert numerical agreement with the CPU reference fixture."""
    np.testing.assert_allclose(
        np.asarray(actual),
        np.asarray(expected),
        rtol=1e-5,
        atol=1e-6,
    )
