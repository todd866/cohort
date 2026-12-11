# Rebuild paired evidence in a different order

Start after implication. A conjunction P ∧ Q carries evidence for both parts. The order of the components matters when constructing another conjunction. [Theorem Proving in Lean 4, §3.3 Propositional Logic](https://lean-lang.org/theorem_proving_in_lean4/Propositions-and-Proofs/#propositional-logic) (accessed 2026-12-09).

**Worked example.** A signed and dated slip can support a check for the date alone. Requiring a dated and signed slip calls for evidence of both facts.

**On paper.** Write P beside an approval and Q beside a timestamp. Given one bundle labeled P ∧ Q, sketch a new bundle labeled Q ∧ P and draw an arrow for each piece of evidence. Then open [Starter.lean](lean/Starter.lean). Leave the theorem statement fixed and replace the placeholder with your proof. From the repository root:

```sh
cd subjects/mathematics/applied-discrete-mathematics/enrichment
lake env lean -DwarningAsError=true conjunction/lean/Starter.lean
```

The untouched proof reports an error naming `sorry`. A completed proof exits successfully. If Lean reports an unsolved goal, write the remaining proposition and the hypotheses currently available. See the [Lean toolchain guide](../../../../../docs/toolchains/lean.md) for setup.

<details><summary>First hint</summary>

How many components must the new goal contain?

</details>

<details><summary>Second hint, after another attempt</summary>

Give each component of your input a name on paper. Match the goal's left component first.

</details>

**Teach back.** Why would evidence for only P suffice for one projection but fail for the new pair? When ready for a fresh problem, open [Variation.lean](lean/Variation.lean). Use the same strict command with `Variation.lean` in place of `Starter.lean`. Save your paper reasoning before typing the proof.

Original theorem statements, examples, exercise and hints by OpenAI Codex, 2026-12-09. Both proof bodies belong to the learner.
