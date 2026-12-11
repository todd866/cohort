"""
E078 §2.1 Riemann sums — independent Julia variant (starter).

Learner-owned exercise: implement each function so `test/runtests.jl` passes.
See the first-session guide in the project README for the REPL and setup.
Hints live in `hints/level-{1,2,3}.md`; reveal one at a time.
"""
module RiemannSums

export partition_width, partition_points, sample_point, rectangle_area, riemann_sum

"""Width of one subinterval when `[a, b]` is split into `n` equal parts."""
function partition_width(a::Real, b::Real, n::Integer)
    error("not yet implemented")
end

"""The `n + 1` boundary points of the equal partition, ascending."""
function partition_points(a::Real, b::Real, n::Integer)
    error("not yet implemented")
end

"""Sample coordinate inside the `index`-th (1-based) subinterval for method
`:left`, `:right`, or `:midpoint`."""
function sample_point(a::Real, b::Real, n::Integer, index::Integer, method::Symbol)
    error("not yet implemented")
end

"""Area of one rectangle: width times the function value at the sample point."""
function rectangle_area(f::Function, left::Real, right::Real, sample::Real)
    error("not yet implemented")
end

"""Riemann sum of `f` over `[a, b]` with `n` subintervals."""
function riemann_sum(f::Function, a::Real, b::Real, n::Integer, method::Symbol)
    error("not yet implemented")
end

end
