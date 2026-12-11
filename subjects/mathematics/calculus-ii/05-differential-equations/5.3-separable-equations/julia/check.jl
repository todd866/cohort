include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    concentration,
    [
        0 => 1,
        1 => 1/3,
        2 => 1/5,
    ],
    "If your prediction becomes negative at a positive time, check the sign from integrating y⁻².",
)
