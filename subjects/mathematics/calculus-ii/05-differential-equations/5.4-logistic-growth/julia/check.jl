include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    growth_rate,
    [
        0 => 0,
        6 => 1.5,
        12 => 0,
        18 => -4.5,
    ],
    "If the rate grows without limit, examine the factor that measures the remaining capacity.",
)
