# PyTorch learning laboratory

Isolated, CPU-first PyTorch workspace for the human-led learning track in
[issue #49](https://github.com/rmems/ebbifold/issues/49). It is intentionally
separate from the study engine: PyTorch, Jupyter, and CUDA-related
packages are not dependencies of the scheduler, corpus, or review API.

## Environment setup

Use Python 3.12 and `uv` from this directory:

```powershell
cd subjects/artificial-intelligence/intro-to-ai-engineering/enrichment/tensor-autograd/pytorch
uv sync --locked --group dev
uv run --no-sync pytest -q
```

On Unix shells, use `.venv/bin/python`; on Windows, uv creates
`.venv\Scripts\python.exe`.

### CPU pathway

The locked default `torch` dependency uses PyTorch's CPU wheel index as the
CPU-first development pathway. It is sufficient for the first tensor/autograd
exercise and keeps GPU support opt-in rather than assumed.

### Optional GPU placement comparison

The [first PyTorch session](../../../../../../docs/toolchains/pytorch.md) gives the comparison command for an isolated CUDA build. It preserves the CPU lock and prints the devices on which work actually ran. Check the driver with `nvidia-smi` and follow the documented PyTorch 2.7.1 wheel matrix for the target machine.

## PyCharm setup

1. Open the repository root in PyCharm.
2. Mark `subjects/artificial-intelligence/intro-to-ai-engineering/enrichment/tensor-autograd/pytorch` as a source root only if you want imports from
   this isolated workspace; do not mix it with the study engine environment.
3. Configure the project interpreter as the existing environment
   `subjects/artificial-intelligence/intro-to-ai-engineering/enrichment/tensor-autograd/pytorch/.venv/Scripts/python.exe` on Windows or
   `subjects/artificial-intelligence/intro-to-ai-engineering/enrichment/tensor-autograd/pytorch/.venv/bin/python` on Unix.
4. Set the pytest working directory for these tests to
   `subjects/artificial-intelligence/intro-to-ai-engineering/enrichment/tensor-autograd/pytorch`.
5. Use the same interpreter for the debugger. Breakpoints in
   `starter.py` should run in this environment,
   not the core engine environment.

## Minimal notebook support

Install the optional notebook kernel only when needed:

```powershell
uv sync --locked --group dev --group notebooks
uv run python -m ipykernel install --user --name ebbifold-pytorch
```

PyTorch notebooks are for exploration; the checked exercise tests remain the
verification gate.

## Validation snapshot

Validated on 2026-12-04 in the Devin Windows VM:

- Python 3.12.16 with `torch==2.7.1+cpu` from the lockfile.
- `uv run --no-sync pytest -q`: **4 passed, 2 skipped**. The two
  skips are the intentionally unimplemented learner-owned functions.
- Newer Windows CPU wheels tested locally (`torch 2.14.1+cpu` and
  `torch 2.15.0+cpu`) failed DLL initialization in this VM before any tensor
  operation; therefore the reproducible CPU baseline is pinned to the tested
  2.7.x series. This does not constrain a separately validated CUDA build.
- RTX 50-series/Blackwell execution remains unvalidated until run on the
  learner's actual GPU with the exact PyTorch CUDA build recorded.

## First exercise

Open `README.md`, predict the outputs by hand,
then implement the protected functions in
`starter.py` yourself. Agents may explain,
review, and repair scaffolding, but must not implement those functions for the
learner.

## Free learning references

- [Daniel Bourke — Learn PyTorch](https://www.learnpytorch.io/)
- [Official PyTorch tutorials](https://docs.pytorch.org/tutorials/)
- [PyTorch tensor documentation](https://docs.pytorch.org/docs/stable/tensors.html)
- [PyTorch autograd documentation](https://docs.pytorch.org/docs/stable/autograd.html)
- [PyTorch CUDA semantics](https://docs.pytorch.org/docs/stable/notes/cuda.html)
- [Hugging Face LLM Course](https://huggingface.co/learn/llm-course/chapter1/1)
- [Hugging Face Smol Course](https://huggingface.co/learn/smol-course/en/unit0/1)

These are references, not copied courseware. Exercise text here is original;
restricted educational materials must not be redistributed.
