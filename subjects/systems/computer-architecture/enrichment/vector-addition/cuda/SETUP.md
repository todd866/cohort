# CUDA learning laboratory

Isolated Python-first CUDA workspace for the human-led GPU architecture track
in [issue #50](https://github.com/rmems/ebbifold/issues/50). It is separate
from both the core engine and the PyTorch lab so heavy GPU dependencies remain
opt-in.

## Environment setup

Use Python 3.12 and `uv` from this directory:

```powershell
cd subjects/systems/computer-architecture/enrichment/vector-addition/cuda
uv sync --locked --group dev
uv run --no-sync pytest -q
```

CPU reference tests must run without a GPU. GPU tests use explicit skips when
CUDA is unavailable; a skip means **not tested on GPU**, never success.

## Kernel-authoring interface evaluation

| Interface                        | Role in this lab                                              | Boundary                                                                                         |
| -------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Numba-CUDA                       | Initial Python-authored kernel interface                      | Best fit for the first vector-add exercise because thread indexing is explicit and Python-first. |
| cuda-python                      | CUDA driver/runtime API bindings                              | Useful for diagnostics and control, but bindings alone are not a kernel-authoring model.         |
| PyTorch CUDA                     | Device placement, tensors, synchronization, training behavior | Owned by #49; not a substitute for writing an explicit kernel in #50.                            |
| Triton                           | Later ML kernel authoring                                     | Valuable after CUDA architecture fundamentals; not a prerequisite for the first exercise.        |
| CUDA C++ / Rust host integration | Optional later systems track                                  | Not required for this vertical slice.                                                            |

## Hardware and driver diagnostics

Run the non-destructive diagnostic helper:

```powershell
uv run python diagnostics.py
```

It reports Python/platform details, `nvidia-smi` availability, Numba-CUDA
visibility, device names, and compute capability when available. It does not
install drivers, change system configuration, or treat lack of hardware as a
failure.

For RTX 50-series Blackwell devices, validate the actual driver, CUDA runtime,
Numba-CUDA support, and compute capability before measuring. Blackwell support
is version-sensitive; do not infer it from the GPU marketing name alone. Record
the exact versions and whether execution was actually performed.

## Benchmarking boundary

`benchmark.py` provides a reusable runner with warmup, repeated measurements,
synchronization hooks, and raw timing preservation. It deliberately does not
claim a speedup. When comparing CPU and GPU implementations, record whether
each measurement is:

- kernel-only, excluding host/device transfer;
- transfer-inclusive end-to-end;
- measured, theoretical, or simulated;
- skipped because hardware was unavailable.

## Validation snapshot

Validated on 2026-12-04 in the Devin Windows VM:

- Python 3.12.16 with `numba-cuda==0.30.4` and `numba==0.68.1` from the
  lockfile.
- `uv run --no-sync pytest -q`: **9 passed, 1 skipped**. The skip is
  the intentionally unimplemented learner-owned CUDA kernel.
- CPU reference, benchmark, diagnostics, validation, and incorrect-result
  detection tests passed.
- No compatible CUDA device was validated on this VM; GPU execution remains
  outstanding and must not be inferred from the skip.
- RTX 50-series/Blackwell execution remains unvalidated until run on the
  learner's actual GPU with the exact driver/CUDA/Numba-CUDA versions recorded.

The migrated lock caps NumPy below 2.5 for Numba-CUDA 0.30.4. Its compiler imports `row_stack`, removed in NumPy 2.5. A one-thread backend check distinguishes working GPU execution from device discovery. [NumPy 2.5 release notes, expired deprecations](https://github.com/numpy/numpy/blob/main/doc/source/release/2.5.0-notes.rst) (accessed 2026-12-09).

## First exercise

Open `README.md`, predict the thread mapping by hand,
then implement the protected CUDA kernel yourself. The CPU reference and test
fixtures are scaffolding; the custom CUDA kernel is learner-owned.

## Free educational references

- [NVIDIA CUDA Programming Guide](https://docs.nvidia.com/cuda/cuda-programming-guide/index.html)
- [NVIDIA CUDA Python](https://developer.nvidia.com/cuda/python)
- [NVIDIA Accelerated Computing Hub](https://github.com/NVIDIA/accelerated-computing-hub)
- [NVIDIA open-source training materials](https://www.nvidia.com/en-us/training/open-source/)
- [Numba-CUDA documentation](https://nvidia.github.io/numba-cuda/)
- [GPU MODE lectures](https://github.com/gpu-mode/lectures)
- [Triton tutorials](https://triton-lang.org/main/getting-started/tutorials/)
- [PyTorch CUDA semantics](https://docs.pytorch.org/docs/stable/notes/cuda.html)

These are references, not copied courseware. Exercise text here is original;
restricted educational materials must not be redistributed.
