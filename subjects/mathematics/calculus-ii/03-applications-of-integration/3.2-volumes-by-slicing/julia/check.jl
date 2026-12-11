include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    washer_volume,
    [
        0 => 0,
        1 => 4pi/3,
        3 => 18pi,
    ],
    "For a zero-volume or cylinder-shaped result, draw the cross-section halfway down the solid.",
)
