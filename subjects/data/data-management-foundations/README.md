# Data Management – Foundations

Begin on paper with the [three stations and four readings](practice/mysql.sql). Circle primary keys, draw the two foreign-key relationships and predict how many rows a join will produce. The fixture includes a missing voltage, a repeated voltage from two different observations and a station with no readings.

The BSAIE *Program Guidebook*, catalog 202607, PDF p. 16, identifies three groups of outcomes. Chapter 1 practices explaining tables and SQL commands. Chapters 2–3 practice creating, modifying and querying records. Chapter 4 practices identifying keys and normalizing a design. Chapter 5 connects physical organization to query plans. These exercises use original data. Each chapter ledger distinguishes full section readings from headings withheld in the printed export.

## Chapters

- [Chapter 1 · Introduction to Databases](01-introduction-to-databases/README.md)
- [Chapter 2 · Database Management](02-database-management/README.md)
- [Chapter 3 · Complex Queries](03-complex-queries/README.md)
- [Chapter 4 · Database Design](04-database-design/README.md)
- [Chapter 5 · Indexes](05-indexes/README.md)

## Run an exercise in Devin

1. Open [mysql.sql](practice/mysql.sql) and press **Ctrl+Shift+Enter**. Choose your local MySQL connection, **Ebbifold practice** on Raul's setup. This file creates `d426_sandbox` and restores the sample rows. Rerunning it deletes everything in that sandbox, so save your SQL in the editor before resetting it.
2. Open the exercise's `starter.sql`. Press **Ctrl+Alt+C** (**Change Active Connection**) and select **d426_sandbox** under the same local MySQL connection. Use the same database in any query tab you open to check your results.
3. Write your SQL and press **Ctrl+Shift+Enter** to run the file. Compare the results with **Verify** in the exercise guide. To run just one statement, select it and press **Ctrl+Enter**.

The [AIModel exercise](02-database-management/2.3-tables/README.md#create-the-aimodel-table-in-mysql) uses your existing `practice` database. The four enrichment exercises each link to their own sample setup after the shared reset.

The repository's existing SQLite contracts remain available for regression tests. The Devin exercises use the MySQL fixtures and the checks in each guide.

## Apply SQL to project data

1. [Reconcile repair outcomes and independent replay](enrichment/factory-sql/01-repair-counts/README.md).
2. [Model episodes, ordered steps and an empty episode](enrichment/factory-sql/02-episodes/README.md).
3. [Stage reordered CSV fields and promote complete, unique observations](enrichment/factory-sql/03-staging/README.md).
4. [Compare a synthetic offline telemetry fixture with a pinned measured sample](enrichment/gaming-telemetry/README.md).
