"""Learner-owned error measurement for a family of numerical estimates."""
module Refinement

export error_trace

"""Return one named tuple per count, preserving the input order.

For each positive integer n, estimator(n) supplies one estimate. Return a vector
with fields n, estimate, signed_error (estimate minus exact), and absolute_error.
Accept an empty counts vector. Reject a nonpositive count with DomainError.
Replace missing with your implementation after recording your prediction.
"""
function error_trace(estimator, exact::Real, counts::AbstractVector{<:Integer})
    missing
end

end
