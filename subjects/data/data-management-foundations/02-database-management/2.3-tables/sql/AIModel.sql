-- Active: 1796969067175@@127.0.0.1@33307@practice
DROP TABLE IF EXISTS AIModel;

CREATE TABLE AIModel ( -- Creates table named AIModel
    ID INT PRIMARY KEY, -- Using Primary Key to uniquely identifies each row and prohibits NULL values
    Company VARCHAR(100), -- Using VARCHAR to store variable length strings up to 100 characters
    ModelName VARCHAR(100), -- Using VARCHAR to store variable length strings up to 100 characters
    ReleaseDate DATE, -- Using DATE to store date values
    Accuracy DECIMAL(5,2) -- Using DECIMAL to store decimal values with precision 5 and scale 2
);

INSERT INTO AIModel (ID, Company, ModelName, ReleaseDate, Accuracy) 
VALUES (1, 'OpenAI', 'GPT-6.2 Sol', '2026-11-17', 65.00),
       (2, 'OpenAI', 'GPT-6.2 Astra', '2026-11-17', 66.00),
       (3, 'Anthropic', 'Claude-5.2 Fable', '2026-11-09', 70.35),
       (4, 'Anthropic', 'Claude-5.5 Opus', '2026-10-22', 68.60),
       (5, 'Meta', 'Muse Ember 1.1', '2026-12-08', 52.16),
       (6, 'Google', 'Gemini 4 Neon', '2026-11-18', 69.76);

-- Add parameterCount to AIModel
ALTER TABLE AIModel
ADD ParameterCount INT;

-- Rename the Accuracy column to BenchmarkScore
ALTER TABLE AIModel
CHANGE Accuracy BenchmarkScore DECIMAL(5,2);

-- Increase ModelName capacity to 200 characters
ALTER TABLE AIModel
MODIFY ModelName VARCHAR(200);

-- Drop ParameterCount column
ALTER TABLE AIModel
DROP COLUMN ParameterCount;

-- Retrieve ll columns and rows from AIModel
SELECT *
FROM AIModel;

SHOW CREATE TABLE AIModel;

SHOW COLUMNS FROM AIModel;