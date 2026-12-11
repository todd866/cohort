-- Sample rows for this exercise. Run the shared D426 reset first.
USE d426_sandbox;

CREATE TABLE candidate(source_line INT PRIMARY KEY, outcome VARCHAR(20), replay VARCHAR(20));
INSERT INTO candidate VALUES
    (1,'accepted','replayed'), (2,'accepted','replayed'), (3,'accepted','replayed'),
    (4,'accepted','replayed'), (5,'accepted','not_replayed'), (6,'rejected','not_replayed');
