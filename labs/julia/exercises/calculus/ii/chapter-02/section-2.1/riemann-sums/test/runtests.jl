# Deterministic behavioral contract for the Julia Riemann-sum variant.
# Expected values mirror the verified Python reference implementation.
# While starter functions throw "not yet implemented" the affected checks
# print a skip line; a wrong implementation fails the testset.
using Test
include("../src/RiemannSums.jl")
using .RiemannSums

const ATOL = 1e-12

"""Run `f`, returning (:ok, value), (:skip, nothing) while the starter is
unimplemented, or rethrowing any genuine error."""
function attempt(f)
    try
        return (:ok, f())
    catch err
        if err isa ErrorException && occursin("not yet implemented", err.msg)
            return (:skip, nothing)
        end
        rethrow()
    end
end

function check(f, expected)
    status, value = attempt(f)
    if status == :skip
        println(stderr, "skipping: implement this function in src/RiemannSums.jl")
        return
    end
    if expected isa AbstractVector
        @test value isa AbstractVector && length(value) == length(expected) &&
            all(isapprox.(value, expected; atol=ATOL))
    else
        @test isapprox(value, expected; atol=ATOL)
    end
end

"""Check that `f` throws. Skips while the only error is the unimplemented stub."""
function check_throws(f)
    err = try
        f()
        nothing
    catch err
        err
    end
    if err isa ErrorException && occursin("not yet implemented", err.msg)
        println(stderr, "skipping: implement this function in src/RiemannSums.jl")
        return
    end
    @test err !== nothing
end

@testset "riemann sums contract" begin
    @testset "partition width and nonzero start" begin
        check(() -> partition_width(2, 8, 3), 2.0)
        check(() -> partition_points(2, 8, 3), [2.0, 4.0, 6.0, 8.0])
    end
    @testset "left right and midpoint samples" begin
        check(() -> sample_point(2, 8, 3, 1, :left), 2.0)
        check(() -> sample_point(2, 8, 3, 2, :left), 4.0)
        check(() -> sample_point(2, 8, 3, 2, :right), 6.0)
        check(() -> sample_point(2, 8, 3, 2, :midpoint), 5.0)
        check(() -> sample_point(2, 8, 3, 3, :right), 8.0)
    end
    @testset "rectangle area" begin
        check(() -> rectangle_area(x -> 2.0, 2, 4, 3), 4.0)
    end
    @testset "constant function for every sample rule" begin
        for method in (:left, :right, :midpoint)
            check(() -> riemann_sum(x -> 3.0, 2, 6, 4, method), 12.0)
        end
    end
    @testset "increasing and decreasing functions" begin
        check(() -> riemann_sum(x -> x, 1, 5, 4, :left), 10.0)
        check(() -> riemann_sum(x -> x, 1, 5, 4, :right), 14.0)
        check(() -> riemann_sum(x -> 5 - x, 1, 5, 4, :midpoint), 8.0)
    end
    @testset "known midpoint value" begin
        check(() -> riemann_sum(x -> x^2, 0, 2, 2, :midpoint), 2.5)
    end
    @testset "zero partition count is rejected" begin
        check_throws(() -> partition_width(1, 3, 0))
    end
end
