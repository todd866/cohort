# PyTorch learning laboratory

Isolated, CPU-first PyTorch workspace for the human-led learning track in
[issue #49](https://github.com/rmems/ebbifold/issues/49). It is intentionally
separate from the core `python/` engine: PyTorch, Jupyter, and CUDA-related
packages are not dependencies of the scheduler, corpus, or review API.

## Environment setup

Use Python 3.12 and `uv` from this directory:

```powershell
cd labs/python/pytorch
python -m uv sync --locked --group dev
python -m uv run --no-sync pytest -q
```

On Unix shells, use `.venv/bin/python`; on Windows, uv creates
`.venv\Scripts\python.exe`.

### CPU pathway

The locked default `torch` dependency uses PyTorch's CPU wheel index as the
CPU-first development pathway. It is sufficient for the first tensor/autograd
exercise and keeps GPU support opt-in rather than assumed.

### GPU / NVIDIA Blackwell pathway

Do not assume CUDA availability or compatibility. Validate the actual driver,
PyTorch build, and device before GPU work:

1. Run `nvidia-smi` and record the driver version.
2. Use an official PyTorch CUDA build that supports Blackwell/RTX 50-series
   devices. RTX 50-series cards are compute capability 12.0-class Blackwell
   devices; use a CUDA 12.8-or-newer PyTorch build only after checking the
   current official PyTorch installation matrix.
3. Replace the default torch wheel inside this isolated environment only, for
   example:

   ```powershell
   python -m uv pip install --index-url https://download.pytorch.org/whl/cu128 torch
   ```

   The exact CUDA tag may change; follow the official PyTorch selector rather
   than treating `cu128` as permanent advice.

4. Verify with:

   ```powershell
   python -m uv run python -c "import torch; print(torch.__version__, torch.version.cuda, torch.cuda.is_available()); print(torch.cuda.get_device_name(0), torch.cuda.get_device_capability(0)) if torch.cuda.is_available() else print('CUDA unavailable')"
   ```

A `False` result or a skipped GPU test means **GPU execution was not validated**;
it is never evidence of successful GPU execution.

## PyCharm setup

1. Open the repository root in PyCharm.
2. Mark `labs/python/pytorch` as a source root only if you want imports from
   this isolated workspace; do not mix it with the core `python/` environment.
3. Configure the project interpreter as the existing environment
   `labs/python/pytorch/.venv/Scripts/python.exe` on Windows or
   `labs/python/pytorch/.venv/bin/python` on Unix.
4. Set the pytest working directory for these tests to
   `labs/python/pytorch`.
5. Use the same interpreter for the debugger. Breakpoints in
   `exercises/01_tensor_autograd/starter.py` should run in this environment,
   not the core engine environment.

## Minimal notebook support

Install the optional notebook kernel only when needed:

```powershell
python -m uv sync --locked --group dev --group notebooks
python -m uv run python -m ipykernel install --user --name ebbifold-pytorch
```

PyTorch notebooks are for exploration; the checked exercise tests remain the
verification gate.

## Validation snapshot

Validated on 2026-12-04 in the Devin Windows VM:

- Python 3.12.16 with `torch==2.7.1+cpu` from the lockfile.
- `python -m uv run --no-sync pytest -q`: **4 passed, 2 skipped**. The two
  skips are the intentionally unimplemented learner-owned functions.
- Newer Windows CPU wheels tested locally (`torch 2.14.1+cpu` and
  `torch 2.15.0+cpu`) failed DLL initialization in this VM before any tensor
  operation; therefore the reproducible CPU baseline is pinned to the tested
  2.7.x series. This does not constrain a separately validated CUDA build.
- RTX 50-series/Blackwell execution remains unvalidated until run on the
  learner's actual GPU with the exact PyTorch CUDA build recorded.

## First exercise

Open `exercises/01_tensor_autograd/README.md`, predict the outputs by hand,
then implement the protected functions in
`exercises/01_tensor_autograd/starter.py` yourself. Agents may explain,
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
