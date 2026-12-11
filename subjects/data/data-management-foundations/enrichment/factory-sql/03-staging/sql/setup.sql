-- Sample rows for this exercise. Run the shared D426 reset first.
USE d426_sandbox;

CREATE TABLE staging(line INT PRIMARY KEY, sensor VARCHAR(50) NOT NULL, reading INT);
CREATE TABLE accepted(sensor VARCHAR(50) PRIMARY KEY, reading INT NOT NULL);
INSERT INTO staging VALUES (2,'A',8),(3,'B',NULL),(4,'A',9),(5,'C',6);
