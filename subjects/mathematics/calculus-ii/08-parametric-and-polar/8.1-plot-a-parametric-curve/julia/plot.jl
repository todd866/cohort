include("starter.jl")

"""Trace the learner's positions in time order in a standalone SVG."""
function plot_curve()
    points = [position(t) for t in range(-2, 2; length=81)]
    if any(ismissing, points)
        println("PENDING: implement position(t) in starter.jl before plotting.")
        return
    end
    valid(p) = (p isa Tuple || p isa AbstractVector) &&
               length(p) == 2 && all(v -> v isa Real && isfinite(v), p)
    all(valid, points) || error("Return two finite coordinates for each time.")

    # Use the same scale for both axes. SVG rows increase downward.
    screen_x(x) = 105 + 42x
    screen_y(y) = 200 - 42y
    coords = join(["$(screen_x(x)),$(screen_y(y))" for (x, y) in points], " ")
    first_x, first_y = first(points)
    last_x, last_y = last(points)
    horizontal_ticks = join([
        """<text x="$(screen_x(x))" y="216" text-anchor="middle">$x</text>"""
        for x in -1:3
    ])
    vertical_ticks = join([
        """<text x="98" y="$(screen_y(y)+4)" text-anchor="end">$y</text>"""
        for y in (-4, -2, 2, 4)
    ])
    # Keep the plot available after Julia exits without overwriting an earlier attempt.
    path = joinpath(mktempdir(; cleanup=false), "parametric-curve.svg")
    open(path, "w") do output
        println(output, """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 330 400" role="img" aria-labelledby="title desc">
        <title id="title">Your parametric trace</title>
        <desc id="desc">Points joined in increasing parameter order from minus two to two. Endpoints are labelled.</desc>
        <rect width="330" height="400" fill="white"/>
        <path d="M20 200h280 M105 12v376" fill="none" stroke="#999"/>
        <g fill="#444" font-size="11">$horizontal_ticks$vertical_ticks</g>
        <text x="296" y="195">x</text><text x="111" y="20">y</text>
        <polyline points="$coords" fill="none" stroke="#176276" stroke-width="3"/>
        <text x="$(screen_x(first_x)+6)" y="$(screen_y(first_y))">start</text>
        <text x="$(screen_x(last_x)+6)" y="$(screen_y(last_y))">finish</text>
        </svg>""")
    end
    println("Open this SVG in your browser: ", path)
end

plot_curve()
