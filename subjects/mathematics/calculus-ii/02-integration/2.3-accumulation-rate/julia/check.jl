include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    accumulation_rate,
    [
        0 => 0,
        1 => 4,
        -1 => -4,
        3 => 492,
    ],
    "If opposite inputs produce identical rates, check the rate of change of the upper endpoint.",
)
