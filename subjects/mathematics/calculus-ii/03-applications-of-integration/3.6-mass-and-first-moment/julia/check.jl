include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    balance_point,
    [
        1 => 5/9,
        2 => 7/6,
        4 => 22/9,
    ],
    "If the location is outside the rod, label the units of the numerator and denominator.",
)
