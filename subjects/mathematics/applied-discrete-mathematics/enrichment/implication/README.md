# Pass evidence through an implication

A proposition is a statement that can have a proof. An implication gives a way to take evidence of its premise to evidence of its conclusion. [Theorem Proving in Lean 4, §3.2 Working with Propositions as Types](https://lean-lang.org/theorem_proving_in_lean4/Propositions-and-Proofs/#working-with-propositions-as-types) (accessed 2026-12-09).

**Worked example.** When a rule says that every stamped envelope is sorted and a particular envelope is stamped, the stamp supplies the premise. The conclusion concerns that envelope.

**On paper.** Let P stand for “the sensor is calibrated” and Q for “the sensor may enter the test.” Write a short argument from a rule P → Q and a witness of P. Label the premise you supply and the conclusion you need. Then open [Starter.lean](lean/Starter.lean). Leave the theorem statement fixed and replace the placeholder with your proof. From the repository root:

```sh
cd subjects/mathematics/applied-discrete-mathematics/enrichment
lake env lean -DwarningAsError=true implication/lean/Starter.lean
```

The untouched proof reports an error naming `sorry`. A completed proof exits successfully. If Lean reports an unsolved goal, write the remaining proposition and the hypotheses currently available. See the [Lean toolchain guide](../../../../../docs/toolchains/lean.md) for setup.

<details><summary>First hint</summary>

Read the goal at the right of the final colon. Which assumption, if used, could produce that proposition?

</details>

<details><summary>Second hint, after another attempt</summary>

One assumption consumes evidence, and another has the input type it consumes.

</details>

**Teach back.** How would the argument change if the evidence were Q instead of P? When ready for a fresh problem, open [Variation.lean](lean/Variation.lean). Use the same strict command with `Variation.lean` in place of `Starter.lean`. Save your paper reasoning before typing the proof.

Original theorem statements, examples, exercise and hints by OpenAI Codex, 2026-12-09. Both proof bodies belong to the learner.
