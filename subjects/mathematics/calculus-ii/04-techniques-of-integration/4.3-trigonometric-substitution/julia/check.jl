include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    radical_integral,
    [
        0 => 0,
        4 => 4/45,
        -4 => -4/45,
    ],
    "If the endpoint check at b = 0 gives a nonzero result, check both transformed bounds.",
)
