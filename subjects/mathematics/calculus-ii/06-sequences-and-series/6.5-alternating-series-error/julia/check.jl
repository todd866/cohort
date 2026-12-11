include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    alternating_report,
    [
        1 => (1,1/3),
        2 => (2/3,1/5),
        3 => (13/15,1/7),
    ],
    "If the error bound is negative or uses a term already included, label the next omitted term explicitly.",
)
