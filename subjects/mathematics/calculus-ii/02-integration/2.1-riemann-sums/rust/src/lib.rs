//! See docs/toolchains/rust.md at the repository root for Cargo commands.
//! E078 §2.1 Riemann sums — independent Rust variant (starter).
//!
//! Learner-owned exercise: implement each function so the integration tests
//! in `tests/contract.rs` pass. Do not open any reference implementation
//! before your own attempt. Hints live in `hints/level-{1,2,3}.md`; reveal
//! them one at a time.

/// Which endpoint or interior point supplies the rectangle height.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SampleMethod {
    Left,
    Right,
    Midpoint,
}

/// Width of one subinterval when `[a, b]` is split into `n` equal parts.
pub fn partition_width(a: f64, b: f64, n: u32) -> f64 {
    let _ = (a, b, n);
    todo!("implement partition_width")
}

/// The `n + 1` boundary points of the equal partition, ascending.
pub fn partition_points(a: f64, b: f64, n: u32) -> Vec<f64> {
    let _ = (a, b, n);
    todo!("implement partition_points")
}

/// Sample coordinate inside the `index`-th subinterval for the given method.
pub fn sample_point(a: f64, b: f64, n: u32, index: u32, method: SampleMethod) -> f64 {
    let _ = (a, b, n, index, method);
    todo!("implement sample_point")
}

/// Area of one rectangle: width times the function value at the sample point.
pub fn rectangle_area<F: Fn(f64) -> f64>(f: F, left: f64, right: f64, sample: f64) -> f64 {
    let _ = (f, left, right, sample);
    todo!("implement rectangle_area")
}

/// Riemann sum of `f` over `[a, b]` with `n` subintervals.
pub fn riemann_sum<F: Fn(f64) -> f64>(f: F, a: f64, b: f64, n: u32, method: SampleMethod) -> f64 {
    let _ = (f, a, b, n, method);
    todo!("implement riemann_sum")
}
