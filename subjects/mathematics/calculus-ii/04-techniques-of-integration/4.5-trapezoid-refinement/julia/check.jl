include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    trapezoid_error,
    [
        1 => 4/3,
        2 => 1/3,
        4 => 1/12,
    ],
    "If refinement gives the opposite sign, draw the chord on one convex strip and check your subtraction order.",
)
