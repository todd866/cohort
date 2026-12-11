# Your first Cargo session

Install Rust with Cargo and the native linker for your platform. Open the repository root in a terminal. Cargo reads the package in `Cargo.toml` and compiles the starter in `src/lib.rs`. [The Cargo Book, Creating a New Package](https://doc.rust-lang.org/cargo/guide/creating-a-new-project.html) (accessed 2026-12-09).

```sh
cd subjects/mathematics/calculus-ii/02-integration/2.1-riemann-sums/rust
rustc --version
cargo --version
cargo build
cargo run --example first_session
cargo test
```

The example prints `Sampling rule: Left` and exits to the shell. Open [src/lib.rs](../../subjects/mathematics/calculus-ii/02-integration/2.1-riemann-sums/rust/src/lib.rs) and try one function. Run `cargo test -- --show-output` from this directory in a fresh terminal to see which contract bodies return early while they contain `todo!()`. Cargo can report those tests as passed. An incorrect implemented value triggers an assertion failure. If Cargo cannot find the package, change into the directory containing this lesson's `Cargo.toml`.

First-session instructions and sample commands by OpenAI Codex, 2026-12-09. You own the exercise implementation and explanation.
