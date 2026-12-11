include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    trig_accumulation,
    [
        0 => 0,
        pi/2 => 1/3,
        pi => 2/3,
    ],
    "If the second half cancels the first, inspect whether the cosine factor is squared.",
)
