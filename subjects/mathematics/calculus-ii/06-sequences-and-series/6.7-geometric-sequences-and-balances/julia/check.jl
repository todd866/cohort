include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    four_step_report,
    [
        0 => (0,1),
        0.5 => (1/16,15/8),
        -1 => (1,0),
        1 => (1,4),
    ],
    "If the q = 1 case is undefined, use its four actual terms as a check.",
)
