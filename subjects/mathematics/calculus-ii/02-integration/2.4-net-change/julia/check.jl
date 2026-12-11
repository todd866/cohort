include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    tank_volume,
    [
        0 => 7,
        1 => 10,
        2 => 11,
        4 => 7,
    ],
    "If every result differs by the starting volume, put the initial reading into the balance.",
)
