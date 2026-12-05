-- Deterministic fixture for the SQL Riemann-sum variant.
-- One row per scenario; learner queries derive partitions from these params.
CREATE TABLE scenarios (
    scenario TEXT PRIMARY KEY,
    a REAL NOT NULL,
    b REAL NOT NULL,
    n INTEGER NOT NULL
);
