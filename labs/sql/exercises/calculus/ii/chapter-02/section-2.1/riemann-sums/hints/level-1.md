# Level 1 — recursive partitions in SQL

SQL has no loops, but a recursive common table expression can generate rows:
`WITH RECURSIVE seq(idx) AS (SELECT 0 UNION ALL SELECT idx + 1 FROM seq
WHERE idx < ...)`. Think about which scenario row you join against and how
many boundary points a partition of `n` subintervals has.
