-- Reset only the dedicated course sandbox. This deletes its previous contents.
DROP DATABASE IF EXISTS d426_sandbox;
CREATE DATABASE d426_sandbox CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs;
USE d426_sandbox;

CREATE TABLE station (
    id INT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    parent_id INT,
    FOREIGN KEY (parent_id) REFERENCES station(id)
);

CREATE TABLE reading (
    id INT PRIMARY KEY,
    station_id INT NOT NULL,
    volts DOUBLE CHECK (volts >= 0),
    FOREIGN KEY (station_id) REFERENCES station(id)
);

INSERT INTO station VALUES (1, 'Aster', NULL);
INSERT INTO station VALUES (2, 'Birch', 1), (3, 'Cedar', 1);
INSERT INTO reading VALUES (11, 1, 8.0), (12, 1, NULL), (13, 2, 12.0), (14, 2, 12.0);
