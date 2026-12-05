# Rust lab workspace

Rust exercises are optional variants, not prerequisites for the E078 Python
pilot. Each exercise is an independently buildable Cargo project with its own
starter, contract tests, graduated hints, and learner-owned implementation.
Competency IDs come only from the canonical registry (`curriculum/`).

## Quickstart

```
cd exercises/calculus/ii/chapter-02/section-2.1/riemann-sums
cargo test
```

`todo!()` starter bodies return early — tests report as passed with a skip note visible only under `cargo test -- --nocapture`, so read a green run as "nothing failed", not "implemented"; wrong implementations
fail. Implement `src/lib.rs` yourself — hints in `hints/` reveal one level at
a time.

## Tooling

- rustup-managed stable toolchain (verified with rustc 1.99).
- JetBrains RustRover: open the exercise directory as a Cargo project; the
  test harness runs from the gutter icons on `tests/contract.rs`.
