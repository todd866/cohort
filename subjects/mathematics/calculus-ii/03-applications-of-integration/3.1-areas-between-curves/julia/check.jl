include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    gap_area,
    [
        0 => 0,
        1 => 1/6,
        2 => 1,
        3 => 29/6,
    ],
    "If an extended right boundary reduces the total area, check which curve sits above the other after the crossing.",
)
