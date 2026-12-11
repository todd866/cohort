include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    rate_residual,
    [
        0 => -3,
        2 => -exp(1),
        3 => 0,
    ],
    "If every k returns zero, ensure you differentiated the proposed curve rather than substituting the desired ODE for its derivative.",
)
