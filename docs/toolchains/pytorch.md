# Your first CPU PyTorch session

Install uv and use Python 3.12. Start in a terminal in the repository root. This project locks the CPU wheel and the test tools.

```sh
cd subjects/artificial-intelligence/intro-to-ai-engineering/enrichment/tensor-autograd/pytorch
uv --version
uv sync --locked --python 3.12
uv run --no-sync python -i starter.py
```

At Python's `>>>` prompt enter the following lines. The unprefixed line is expected output.

```pycon
>>> torch.tensor([2, 4]).device.type
'cpu'
>>> exit()
```

Open [starter.py](../../subjects/artificial-intelligence/intro-to-ai-engineering/enrichment/tensor-autograd/pytorch/starter.py) and record a prediction for the loss in the [topic](../../subjects/artificial-intelligence/intro-to-ai-engineering/enrichment/tensor-autograd/README.md). In a fresh terminal in the same project run the file and focused checks.

```sh
uv run --no-sync python starter.py
uv run --no-sync pytest -q
uv run --no-sync python compare_devices.py
```

The script defines the learner functions and exits quietly. The device comparison prints `cpu sum of squares = 20` and a CUDA skip in the locked CPU build. A `ModuleNotFoundError` for `torch` usually means the wrong interpreter ran. Repeat the sync and use the `uv run --no-sync` commands above.

**Optional NVIDIA comparison.** Predict whether placement should change the exact result for these two small integers. On a supported Windows or Linux system with a compatible driver, this separate environment runs the PyTorch 2.7.1 CUDA 12.8 build. It downloads a large GPU wheel on the first run. [PyTorch, previous versions, v2.7.1](https://pytorch.org/get-started/previous-versions/#v271) and [Tensor.to, 2.7](https://docs.pytorch.org/docs/2.7/generated/torch.Tensor.to.html) (accessed 2026-12-09).

```sh
uv run --isolated --no-project --python 3.12 --with torch==2.7.1+cu128 --index https://download.pytorch.org/whl/cu128 python compare_devices.py
```

On a visible CUDA device the second line includes `cuda:0 sum of squares = 20` and the detected hardware name. If CUDA is unavailable, keep the CPU observation and record the skip. Neither command measures speed.

Original examples, instructions and new checks by OpenAI Codex, 2026-12-09. Learner-owned functions remain unfinished.
