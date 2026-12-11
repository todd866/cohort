include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    integrated_sensitivity,
    [
        1 => 0,
        4 => log(3)/2,
        13 => log(9)/2,
    ],
    "If all values are twice the expected amount, differentiate the inner linear expression again.",
)
