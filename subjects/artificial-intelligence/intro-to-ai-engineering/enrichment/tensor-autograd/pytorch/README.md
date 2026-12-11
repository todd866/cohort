# Exercise 01 — tensors and scalar autograd

Start with the [topic guide](../README.md) and [first PyTorch session](../../../../../../docs/toolchains/pytorch.md). Open [starter.py](starter.py). The shell commands below assume this directory and the locked setup in [SETUP.md](SETUP.md).

**Track:** Independent PyTorch enrichment
**Registry competencies:** `competency:e077:enrichment:pytorch-tensor-operations`,
`competency:e077:enrichment:pytorch-autograd`
**Official alignment:** unknown; this is original enrichment practice, not an
official WGU competency claim or assessment.

## Purpose

Build confidence with tensor shapes, broadcasting, matrix multiplication, and
scalar autograd before moving to loss functions or training loops. This first
exercise must run on CPU.

## Human-first boundary

You own the mathematical prediction and the implementation in `starter.py`.
An agent may explain concepts, inspect failures, review your patch, and repair
scaffolding, but must not write the protected functions for you. Use hints one
at a time and only after attempting the exercise.

## Before coding

Write down your prediction before running the tests:

1. For `x = [[0, 1, 2], [3, 4, 5]]` and
   `w = [[1, 0, 2], [-1, 2, 0]]`, what are the shapes of `x`, `w`, and
   `x @ w.T`?
2. If `bias = [1, 2, 3]`, what broadcast shape is used in `x * w + bias`?
3. For `y = sin(w*x) + b^2` with `w = 1.5`, `x = 2.0`, and `b = -0.25`,
   derive `dy/dw` and `dy/db` by hand.
4. Estimate the numerical values before checking them with PyTorch.

The [weight-loss experiment](../README.md) is a smaller CPU entry point. Open the [first hint](loss-hint.md) only after writing your prediction.

## Implementation task

In `starter.py`:

1. Implement `tensor_operations()` so it creates the tensors described in the
   docstring, computes the elementwise/broadcast result and matrix product,
   and returns them with stable keys.
2. Implement `scalar_autograd()` so it constructs the scalar expression,
   calls backward, and returns the value plus the two gradients.
3. Do not edit the tests to make an incorrect implementation pass.
4. Run:

   ```powershell
   uv run --no-sync pytest -q
   ```

Unimplemented functions are skipped. Once implemented, incorrect numerical
results must fail; a skip is not mastery.

## Expected mathematical behavior

The tests compare CPU float32 tensors within a small tolerance. You should be
able to explain every value without reading it from a reference solution. No
reference implementation is provided for this exercise.

## Graduated hints

Use only the first hint you need, then stop and attempt the work again:

1. `hints/level-1.md` — orientation
2. `hints/level-2.md` — shape/calculus structure
3. `hints/level-3.md` — debugging focus

## Delayed recall variant

After approximately one week, use `delayed_recall.md` without opening your
original implementation. Record the attempt privately in `.attempts/`; do not
commit private progress.

## References

- [Learn PyTorch — tensors](https://www.learnpytorch.io/00_pytorch_fundamentals/)
- [PyTorch tensor documentation](https://docs.pytorch.org/docs/stable/tensors.html)
- [PyTorch autograd documentation](https://docs.pytorch.org/docs/stable/autograd.html)

These references inform the exercise; the instructions and fixture values are
original to ebbifold.
