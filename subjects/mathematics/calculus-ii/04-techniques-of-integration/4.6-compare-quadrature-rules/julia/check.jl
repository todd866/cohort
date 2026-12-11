include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    two_estimates,
    [
        2 => (3.5,4),
        4 => (3.875,4),
        8 => (3.96875,4),
    ],
    "If both numbers drift on this cubic, check the alternating Simpson weights and total interval length.",
)
