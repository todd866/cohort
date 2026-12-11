-- Inspect only the definition MySQL stored in the current practice database.
SELECT CASE
    WHEN COUNT(*) = 0 THEN 'Look at the table name in your statement. The exercise calls it AIModel.'
    WHEN COUNT(*) <> 4 THEN 'Count the columns in your table and compare their names with the four in the guide.'
    WHEN SUM(COLUMN_NAME IN ('ID', 'ModelName', 'ReleaseDate', 'Accuracy')) <> 4
        THEN 'Compare each column name with the spelling in the guide.'
    WHEN SUM(COLUMN_NAME = 'ID' AND DATA_TYPE IN ('tinyint', 'smallint', 'mediumint', 'int', 'bigint')) <> 1
        THEN 'Revisit ID. Which type stores whole numbers?'
    WHEN SUM(COLUMN_NAME = 'ModelName' AND DATA_TYPE = 'varchar' AND CHARACTER_MAXIMUM_LENGTH = 100) <> 1
        THEN 'Revisit ModelName. Its text can vary in length up to 100 characters.'
    WHEN SUM(COLUMN_NAME = 'ReleaseDate' AND DATA_TYPE = 'date') <> 1
        THEN 'Revisit ReleaseDate. It should hold a calendar day without a time of day.'
    WHEN SUM(COLUMN_NAME = 'Accuracy' AND DATA_TYPE = 'decimal' AND NUMERIC_PRECISION = 5 AND NUMERIC_SCALE = 2) <> 1
        THEN 'Revisit Accuracy. Which number counts all digits, and which counts only fractional digits?'
    ELSE 'PASS'
END AS feedback
FROM information_schema.columns
JOIN information_schema.tables USING (TABLE_SCHEMA, TABLE_NAME)
WHERE TABLE_SCHEMA = DATABASE()
  AND (CAST(TABLE_NAME AS BINARY) = 'AIModel' OR (@@lower_case_table_names <> 0 AND LOWER(TABLE_NAME) = 'aimodel'))
  AND TABLE_TYPE = 'BASE TABLE';
