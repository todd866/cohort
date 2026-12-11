from __future__ import annotations

import ast
import importlib.util
from pathlib import Path

import numpy as np
import pytest

LAB_ROOT = Path(__file__).resolve().parents[1]
STARTER_PATH = LAB_ROOT / "starter.py"


def _load_starter():
    spec = importlib.util.spec_from_file_location("vector_add_starter", STARTER_PATH)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


starter = _load_starter()


def _kernel_is_unimplemented() -> bool:
    tree = ast.parse(STARTER_PATH.read_text(encoding="utf-8"))
    for node in tree.body:
        if isinstance(node, ast.FunctionDef) and node.name == "vector_add_kernel":
            return any(
                isinstance(child, ast.Raise)
                and isinstance(child.exc, ast.Call)
                and isinstance(child.exc.func, ast.Name)
                and child.exc.func.id == "NotImplementedError"
                for child in ast.walk(node)
            )
    return True


def test_cpu_reference_small_and_non_block_multiple_sizes():
    for size in (0, 1, 3, 127, 257):
        a = np.arange(size, dtype=np.float32)
        b = (np.arange(size, dtype=np.float32) * 2.0) + 1.0
        expected = a + b
        actual = starter.vector_add_cpu_reference(a, b)
        starter.assert_vector_add_close(actual, expected)


def test_cpu_reference_rejects_shape_mismatch_and_non_vectors():
    with pytest.raises(ValueError):
        starter.vector_add_cpu_reference([1, 2], [1])
    with pytest.raises(ValueError):
        starter.vector_add_cpu_reference([[1]], [[1]])


def test_assertion_helper_detects_incorrect_results():
    with pytest.raises(AssertionError):
        starter.assert_vector_add_close([1.0, 2.0], [1.0, 3.0])


def test_launch_rejects_invalid_block_size_before_gpu_use():
    with pytest.raises(ValueError):
        starter.launch_vector_add([1.0], [2.0], block_size=0)


def _write_probe(output):
    # Exactly one thread and one output slot isolate backend compilation from the exercise.
    output[0] = 8


def _physical_cuda():
    from cuda.pathfinder import DynamicLibNotFoundError

    try:
        from numba import cuda
    except (ImportError, DynamicLibNotFoundError) as error:
        pytest.skip(f"CUDA runtime unavailable: {error}")
    if cuda.config.ENABLE_CUDASIM or not cuda.is_available():
        pytest.skip("physical CUDA device unavailable")
    return cuda


def test_backend_compiles_and_runs_one_gpu_thread():
    cuda = _physical_cuda()
    output = cuda.to_device(np.zeros(1, dtype=np.int32))
    cuda.jit(_write_probe)[1, 1](output)
    assert output.copy_to_host().tolist() == [8]


def test_protected_kernel_on_gpu_or_explicit_skip():
    if _kernel_is_unimplemented():
        pytest.skip("implement the protected vector_add_kernel before GPU validation")

    _physical_cuda()

    for size in (1, 3, 127, 257):
        a = np.arange(size, dtype=np.float32)
        b = (np.arange(size, dtype=np.float32) * 0.5) + 2.0
        actual = starter.launch_vector_add(a, b, block_size=32)
        starter.assert_vector_add_close(actual, starter.vector_add_cpu_reference(a, b))
