//! Deterministic behavioral contract for the Riemann-sum exercise.
//!
//! Expected values mirror the verified Python reference implementation in
//! `labs/python/solutions/e078_riemann_sum.py`; both variants exercise the
//! same mathematics. Tests skip themselves while the starter still has
//! `todo!()` bodies — implement the functions in `src/lib.rs` to activate
//! them, then a wrong implementation fails rather than skips.

use riemann_sums::{
    partition_points, partition_width, rectangle_area, riemann_sum, sample_point, SampleMethod,
};
use std::panic::{catch_unwind, AssertUnwindSafe};

/// Run `f`; if it hits a `todo!()`/`unimplemented!()` panic, report the test
/// as skipped by returning early. Any other panic is a real failure.
macro_rules! learner {
    ($body:expr) => {
        match catch_unwind(AssertUnwindSafe(|| $body)) {
            Ok(value) => value,
            Err(payload) => {
                let message = payload
                    .downcast_ref::<String>()
                    .cloned()
                    .or_else(|| payload.downcast_ref::<&str>().map(|s| s.to_string()))
                    .unwrap_or_default();
                if message.contains("not yet implemented") {
                    eprintln!("skipping: implement this function in src/lib.rs");
                    return;
                }
                std::panic::resume_unwind(payload);
            }
        }
    };
}

const EPS: f64 = 1e-12;

fn approx(actual: f64, expected: f64) {
    assert!(
        (actual - expected).abs() < EPS,
        "expected {expected}, got {actual}"
    );
}

#[test]
fn partition_width_and_nonzero_start() {
    learner!({
        approx(partition_width(2.0, 8.0, 3), 2.0);
        assert_eq!(partition_points(2.0, 8.0, 3), vec![2.0, 4.0, 6.0, 8.0]);
    });
}

#[test]
fn left_right_and_midpoint_samples() {
    learner!({
        approx(sample_point(2.0, 8.0, 3, 0, SampleMethod::Left), 2.0);
        approx(sample_point(2.0, 8.0, 3, 1, SampleMethod::Left), 4.0);
        approx(sample_point(2.0, 8.0, 3, 1, SampleMethod::Right), 6.0);
        approx(sample_point(2.0, 8.0, 3, 1, SampleMethod::Midpoint), 5.0);
        approx(sample_point(2.0, 8.0, 3, 2, SampleMethod::Right), 8.0);
    });
}

#[test]
fn rectangle_area_values() {
    learner!({
        approx(rectangle_area(|_| 2.0, 2.0, 4.0, 3.0), 4.0);
    });
}

#[test]
fn constant_function_for_every_sample_rule() {
    for method in [SampleMethod::Left, SampleMethod::Right, SampleMethod::Midpoint] {
        learner!({
            approx(riemann_sum(|_| 3.0, 2.0, 6.0, 4, method), 12.0);
        });
    }
}

#[test]
fn increasing_and_decreasing_functions() {
    learner!({
        approx(riemann_sum(|x| x, 1.0, 5.0, 4, SampleMethod::Left), 10.0);
        approx(riemann_sum(|x| x, 1.0, 5.0, 4, SampleMethod::Right), 14.0);
        approx(riemann_sum(|x| 5.0 - x, 1.0, 5.0, 4, SampleMethod::Midpoint), 8.0);
    });
}

#[test]
fn known_midpoint_value() {
    learner!({
        approx(riemann_sum(|x| x * x, 0.0, 2.0, 2, SampleMethod::Midpoint), 2.5);
    });
}

#[test]
fn zero_partition_count_is_rejected() {
    // A correct implementation rejects n == 0 (panic is the idiomatic Rust
    // contract here). While unimplemented this test skips like the others;
    // once implemented, accepting n == 0 must fail.
    let unimplemented = catch_unwind(AssertUnwindSafe(|| partition_width(1.0, 3.0, 0)))
        .err()
        .map(|payload| {
            payload
                .downcast_ref::<String>()
                .cloned()
                .or_else(|| payload.downcast_ref::<&str>().map(|s| s.to_string()))
                .unwrap_or_default()
                .contains("not yet implemented")
        })
        .unwrap_or(false);
    if unimplemented {
        eprintln!("skipping: implement this function in src/lib.rs");
        return;
    }
    assert!(
        catch_unwind(AssertUnwindSafe(|| partition_width(1.0, 3.0, 0))).is_err(),
        "partition_width must reject n == 0"
    );
}
