# Which element does a worker update?

Start with array indexing on paper and the [C++ baseline](cpp/README.md). The existing [Numba-CUDA workspace](cuda/README.md) provides a tested NumPy baseline, device plumbing and a protected kernel. This is C952 course-level enrichment pending a textbook chapter mapping.

**Vocabulary.** A vector here is a one-dimensional array. Its element index is a zero-based position. A GPU kernel runs many threads, grouped into blocks, over that array. A block may contain a thread whose position is beyond the last element. [NVIDIA, Numba-CUDA documentation, Writing CUDA Kernels](https://nvidia.github.io/numba-cuda/user/kernels.html) (accessed 2026-12-09).

**Worked example.** In `[8, 3, 5]`, the middle value has index 1. An index of 3 would be beyond the end. On paper align `[3, 1, 4]` and `[2, 5, −1]` by index and predict three pairwise sums.

1. Implement the [C++ CPU starter](cpp/starter.hpp). Build and run the small hand case. Explain which values share an index.
2. In [cuda/](cuda/README.md), record the paper mapping for a final partial block and check the existing NumPy reference with `uv run --no-sync pytest -q tests/test_vector_add.py -k cpu_reference`. Check [the configured backend](../../../../../docs/toolchains/cuda.md) first.
3. Write the body of `vector_add_kernel` in [starter.py](cuda/starter.py). The harness compares its copied-back values to the CPU reference. Fix the first mismatching position before comparing any runtimes.

**Teach back.** What could go wrong at the last block, and what work does the host perform before and after a launch? Open [one hint](cuda/hints/level-1.md) after a first attempt. Save the [delayed variation](cuda/delayed_recall.md) for a fresh attempt.

Original examples, instructions and new checks by OpenAI Codex, 2026-12-09. Learner-owned functions remain unfinished.
