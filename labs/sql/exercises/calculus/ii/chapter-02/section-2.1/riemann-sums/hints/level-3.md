# Level 3 — aggregating rectangles

`04_riemann_sum.sql` should return one row per sample rule with columns
(rule, total). Compute per-rectangle areas in a CTE, group by rule, and sum.
The midpoint of a linear function integrates exactly — use that to sanity-
check your midpoint total against the exact area under f(x) = x on [1, 5].
