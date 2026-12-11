# Exercise 01 — vector addition with a learner-authored CUDA kernel

Start with the [topic guide](../README.md) and [first Numba-CUDA session](../../../../../../docs/toolchains/cuda.md). Open [starter.py](starter.py). The shell commands below assume this directory and the locked setup in [SETUP.md](SETUP.md).

**Track:** Independent CUDA / computer architecture enrichment
**Registry competencies:** `competency:c952:enrichment:cuda-thread-indexing`,
`competency:c952:enrichment:gpu-memory-transfers`,
`competency:c952:enrichment:cuda-benchmarking`
**Official alignment:** unknown; this is original enrichment practice, not an
official WGU competency claim or assessment.

## Purpose

Connect GPU architecture concepts to one minimal kernel: vector addition. The
CPU reference is provided so numerical behavior can be checked without GPU
hardware. The custom CUDA kernel body is protected learner work.

## Human-first boundary

You own the thread-indexing reasoning and kernel implementation. An agent may
explain CUDA concepts, maintain fixtures/tests, diagnose environment problems,
and review your patch, but must not write `vector_add_kernel` for you. Use one
hint at a time and attempt the work between hints.

## Before coding

Write down predictions before running tests:

1. If `N = 257` and `block_size = 128`, how many blocks are needed?
2. For thread `(blockIdx.x, threadIdx.x) = (2, 5)`, which global element index
   is implied by the standard one-dimensional mapping?
3. Which threads must not write to the output when `N` is not a multiple of
   the block size?
4. Which operations are host/device transfers, and which are device compute?

## Provided scaffolding

- `vector_add_cpu_reference` implements the CPU reference behavior.
- `launch_vector_add` allocates device arrays, computes grid dimensions,
  launches a supplied kernel, synchronizes, copies back, and returns the output.
- `assert_vector_add_close` checks numerical agreement.
- `benchmark.py` measures warmup and repeated timings when you are ready.

## Protected implementation task

Implement only the body of `vector_add_kernel` in `starter.py`:

1. Compute the global one-dimensional element index for the current thread.
2. Guard out-of-range threads.
3. Add one element from each input array into the output.
4. Do not edit tests to make incorrect indexing pass.

The launch wrapper compiles the Python function with Numba-CUDA when GPU tests
are run. CPU tests must pass even when CUDA is unavailable.

## Verification

Run:

```powershell
uv run --no-sync pytest -q
```

Expected local outcomes:

- CPU reference tests pass everywhere.
- Infrastructure tests confirm incorrect arrays are rejected.
- GPU tests skip when no compatible CUDA device is visible.
- A GPU skip means **not validated on GPU**; do not record it as success.

## Benchmark prompt

After the kernel passes on actual hardware, compare:

1. CPU reference time;
2. kernel-only GPU time with synchronization;
3. transfer-inclusive GPU time.

Use warmup and repeated measurements through `benchmark_operation`. Report raw
times, repetitions, hardware/software versions, and variability. Do not assume
the GPU is faster for small arrays.

## Graduated hints

Use only the first hint you need, then stop and attempt the work again:

1. `hints/level-1.md` — orientation
2. `hints/level-2.md` — indexing structure
3. `hints/level-3.md` — bounds/debugging focus

## Delayed recall variant

After approximately one week, use `delayed_recall.md` without opening your
original implementation. Record the attempt privately in `.attempts/`; do not
commit private progress.

## References

- [NVIDIA CUDA Programming Guide](https://docs.nvidia.com/cuda/cuda-programming-guide/index.html)
- [Numba-CUDA documentation](https://nvidia.github.io/numba-cuda/)
- [NVIDIA CUDA Python](https://developer.nvidia.com/cuda/python)

These references inform the exercise; the instructions, fixtures, and tests are
original to ebbifold.
