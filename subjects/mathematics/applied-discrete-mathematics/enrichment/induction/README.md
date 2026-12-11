# Explain why a counter works for every natural number

Start after conjunction. Induction on a natural number has a base case at zero and a step from an arbitrary n to its successor. A recursive definition lets you examine an individual case by unfolding one layer. [Theorem Proving in Lean 4, ch. 8 Induction and Recursion](https://lean-lang.org/theorem_proving_in_lean4/Induction-and-Recursion/) (accessed 2026-12-09).

**Worked example.** For a counter that starts at zero, checking its outputs for zero, one and two inputs gives three observations. An inductive step must connect an arbitrary earlier count to the next one.

**On paper.** The supplied function ticks once for every successor. Compute the values at zero and two. Write the base claim, the hypothesis for an arbitrary n, and a one-step goal using that hypothesis. Then open [Starter.lean](lean/Starter.lean). Leave the theorem statement fixed and replace the placeholder with your proof. From the repository root:

```sh
cd subjects/mathematics/applied-discrete-mathematics/enrichment
lake env lean -DwarningAsError=true induction/lean/Starter.lean
```

The untouched proof reports an error naming `sorry`. A completed proof exits successfully. If Lean reports an unsolved goal, write the remaining proposition and the hypotheses currently available. See the [Lean toolchain guide](../../../../../docs/toolchains/lean.md) for setup.

<details><summary>First hint</summary>

What does the first equation of ticks say at zero?

</details>

<details><summary>Second hint, after another attempt</summary>

In the successor case, unfold one layer and look for the expression named in the hypothesis.

</details>

**Teach back.** Why would checking another hundred concrete examples still leave a different proof obligation? When ready for a fresh problem, open [Variation.lean](lean/Variation.lean). Use the same strict command with `Variation.lean` in place of `Starter.lean`. Save your paper reasoning before typing the proof.

Original theorem statements, examples, exercise and hints by OpenAI Codex, 2026-12-09. Both proof bodies belong to the learner.
