-- Sample rows for this exercise. Run the shared D426 reset first.
USE d426_sandbox;

CREATE TABLE episode(id INT PRIMARY KEY, title VARCHAR(100) NOT NULL);
CREATE TABLE step(
    episode_id INT, position INT, action VARCHAR(100) NOT NULL,
    PRIMARY KEY (episode_id, position), FOREIGN KEY (episode_id) REFERENCES episode(id)
);
INSERT INTO episode VALUES (1,'Rename a display label'),(2,'Check a date'),(3,'Pending review');
INSERT INTO step VALUES (1,1,'Read'),(1,2,'Edit'),(1,3,'Verify'),(2,1,'Inspect');
