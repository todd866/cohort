include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    spiral_geometry,
    [
        0 => (0,0),
        log(2) => (3,2sqrt(2)),
        log(3) => (8,4sqrt(2)),
    ],
    "If both outputs have the same scale factor, check one is an area and the other a length.",
)
