include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    tangent_slope,
    [
        1 => 0,
        -1 => 0,
        2 => 9/4,
        -2 => -9/4,
    ],
    "If the positive and negative test slopes coincide away from zero, inspect the horizontal derivative.",
)
