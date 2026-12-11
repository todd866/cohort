include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    partial_balance,
    [
        0 => 0,
        1 => 3,
        2 => 1.5,
        4 => 1.875,
    ],
    "If the second balance is larger than the first, inspect the sign of the common ratio.",
)
