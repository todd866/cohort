# Your first Numba-CUDA session

Use Python 3.12 and uv. CPU checks run on ordinary hardware. A compatible NVIDIA driver and Numba-CUDA toolchain are required to execute a GPU kernel. Begin in a terminal at the repository root.

```sh
cd subjects/systems/computer-architecture/enrichment/vector-addition/cuda
uv --version
uv sync --locked --python 3.12
uv run --no-sync python diagnostics.py
uv run --no-sync python -i starter.py
```

At the Python prompt type `vector_add_cpu_reference([3], [4]).tolist()` and expect `[7]`. Enter `exit()` to leave. The diagnostic displays the interpreter, device visibility and driver information it can detect. Its device list describes the system. A numerical check of your own kernel requires an actual launch. [Numba-CUDA, writing and launching kernels](https://nvidia.github.io/numba-cuda/user/kernels.html) (accessed 2026-12-09).

From a fresh terminal in the same directory run the file and focused tests. The starter loads quietly. The CPU reference tests run immediately.

```sh
uv run --no-sync python starter.py
uv run --no-sync pytest -q tests/test_vector_add.py -k cpu_reference
uv run --no-sync pytest -q -rs
```

Record the hand prediction before editing [starter.py](../../subjects/systems/computer-architecture/enrichment/vector-addition/cuda/starter.py). After your implementation a GPU case compares the returned array with the CPU baseline. A separate one-thread check writes the integer 8 on a physical device. It exercises the compiler even while your kernel is unfinished. The `-rs` flag prints the reason for a skip. If the diagnostic reports no device, keep the CPU results and record the GPU case as pending. If a compilation error names an undefined `cuda`, check the global import described beside the protected function.

Original examples, instructions and new checks by OpenAI Codex, 2026-12-09. Learner-owned functions remain unfinished.
