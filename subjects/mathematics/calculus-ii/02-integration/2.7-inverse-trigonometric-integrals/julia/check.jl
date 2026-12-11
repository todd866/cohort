include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    angle_response,
    [
        0 => 0,
        2 => pi/8,
        -2 => -pi/8,
    ],
    "If a magnitude resembles 45 degrees, inspect angular units and the denominator’s scale.",
)
