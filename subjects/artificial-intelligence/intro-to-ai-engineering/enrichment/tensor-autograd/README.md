# How does one weight change a loss?

Begin after the E077 paper prediction and Python evaluation labs. This independent enrichment has two recorded competencies, tensor operations and autograd. Its textbook chapter mapping is pending. Start on CPU with [your first PyTorch session](../../../../../docs/toolchains/pytorch.md).

**Vocabulary and intuition.** A tensor holds values with a shape and device. A scalar loss measures a prediction error. Its gradient with respect to a weight gives the local slope as that weight changes. PyTorch's autograd records operations involving tensors marked for gradients. [PyTorch 2.7, Automatic differentiation](https://docs.pytorch.org/docs/2.7/autograd.html) (accessed 2026-12-09).

**Worked example.** An observed target is 4. If a model predicts 3, its squared error is 1. If the prediction moves to 3.5, its squared error is 0.25. Sketch those two points before deciding which way the curve slopes.

**Your turn.** For input 2 and target 3, predict the loss when the model outputs `weight × input`. Predict whether increasing only the weight from 1 to 1.25 makes the loss grow or shrink. Open [starter.py](pytorch/starter.py) and implement `weight_loss` on CPU. Use a gradient-tracked scalar weight and return the scalar loss and the gradient that autograd computes. In `pytorch/` run `uv sync --locked --python 3.12`, then `uv run --no-sync pytest -q -k weight_loss`. A skip means the function awaits your work. For a mismatch, check whether you predicted the loss or the slope.

For the original tensor, matrix and autograd exercises open [the full workspace](pytorch/README.md). After recording your answer, use the [optional placement comparison](../../../../../docs/toolchains/pytorch.md) to run the same operation on two devices when available. **Teach back:** Why can the loss be positive while its gradient is negative? For a delayed check close the first answer, then open the [independent variation](pytorch/loss-variation.md).

Original examples, instructions and new checks by OpenAI Codex, 2026-12-09. Learner-owned functions remain unfinished.
