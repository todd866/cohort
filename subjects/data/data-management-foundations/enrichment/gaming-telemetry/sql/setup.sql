-- Sample rows for this exercise. Run the shared D426 reset first.
USE d426_sandbox;

CREATE TABLE session(label VARCHAR(50) PRIMARY KEY);
CREATE TABLE observation(
    id INT AUTO_INCREMENT PRIMARY KEY, session_label VARCHAR(50), timestamp_ms INT,
    gpu_mw INT, cpu_w DOUBLE, FOREIGN KEY (session_label) REFERENCES session(label)
);
INSERT INTO session VALUES ('paper-a'),('paper-b');
INSERT INTO observation(session_label,timestamp_ms,gpu_mw,cpu_w) VALUES
    ('paper-a',0,75000,NULL),('paper-a',50,80000,25.0),
    ('paper-b',0,60000,NULL),('paper-b',50,64000,NULL);
