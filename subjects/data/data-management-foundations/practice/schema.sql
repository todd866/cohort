-- Original synthetic observations. A missing reading and a repeated value are intentional.
PRAGMA foreign_keys = ON;
CREATE TABLE station (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    parent_id INTEGER REFERENCES station(id)
);
CREATE TABLE reading (
    id INTEGER PRIMARY KEY,
    station_id INTEGER NOT NULL REFERENCES station(id),
    volts REAL CHECK(volts >= 0)
);
INSERT INTO station VALUES (1, 'Aster', NULL), (2, 'Birch', 1), (3, 'Cedar', 1);
INSERT INTO reading VALUES (11, 1, 8.0), (12, 1, NULL), (13, 2, 12.0), (14, 2, 12.0);
