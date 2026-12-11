# Your first Lean and Lake session

Install Lean's elan toolchain manager or use the official Lean 4.19.0 distribution. The project pins Lean 4.19.0; the first elan run may fetch that version. Open a terminal from the repository root. Lake supplies the workspace environment. [Lean reference, Lake](https://lean-lang.org/doc/reference/latest/Build-Tools-and-Distribution/Lake/) and [Lean 4.19.0 release](https://releases.lean-lang.org/lean4/v4.19.0/) (accessed 2026-12-09).

```sh
cd subjects/mathematics/applied-discrete-mathematics/enrichment
lean --version
lake --version
lake env lean FirstSession.lean
lake env lean -DwarningAsError=true implication/lean/Starter.lean
```

The first file checks the type of a small natural number and evaluates `2 ^ 3`. Look for `Nat` and `8` in the output. These are shell commands. Each compiler invocation exits when the file has been checked. Open [the unfinished theorem](../../subjects/mathematics/applied-discrete-mathematics/enrichment/implication/lean/Starter.lean) in your editor. The strict command exits with an error about `sorry` until you replace the placeholder with a proof. After saving, repeat the same command from a fresh terminal in this project directory. An accepted proof exits quietly with status 0. An unknown identifier or unsolved-goal error names a location to inspect in your proof.

If the shell reports that Lake cannot find the project, confirm you are in the directory with `lakefile.toml` and `lean-toolchain`. The [paper exercise](../../subjects/mathematics/applied-discrete-mathematics/enrichment/implication/README.md) explains when to open a hint or the delayed variant.

First-session guide and setup example by OpenAI Codex, 2026-12-09.
