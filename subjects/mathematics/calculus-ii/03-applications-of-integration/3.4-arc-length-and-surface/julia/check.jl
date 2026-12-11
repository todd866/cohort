include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    cone_geometry,
    [
        0 => (0,0),
        4 => (5,15pi),
        8 => (10,60pi),
    ],
    "If both outputs double on doubling h, label the second quantity in square units.",
)
