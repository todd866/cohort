# Create the AIModel table

You are designing an empty catalog of AI models. Write one MySQL `CREATE TABLE` statement from memory. Give the table the name **AIModel**.

| Column | What it must hold |
| --- | --- |
| `ID` | A whole number |
| `ModelName` | Variable-length text, up to 100 characters |
| `ReleaseDate` | A calendar date with a year, month and day |
| `Accuracy` | An exact decimal value with five digits in total, two of them after the decimal point |

For example, a fictional release on April 3, 2026 has a day as well as a month and a year. The catalog only needs its structure for this exercise. On paper, predict how many digits can go **before** the decimal point in `Accuracy`.

## Start in your IDE

In the Devin terminal at the repository root, run these two lines. They work in Windows Command Prompt and PowerShell.

```powershell
cd subjects/data/data-management-foundations/02-database-management/2.3-tables/mysql
python check.py
```

Open `.attempts/AIModel.sql` in the editor. The first run copies the [blank starter](starter.sql) there and reports **Unfinished** (exit 2). Each later run keeps your file. Write the statement, save it, and run `python check.py` again from the same directory.

The checker starts a fresh local MySQL server, runs your file and inspects the resulting table. A syntax error or a mismatch gives you something to revise (exit 1). A match prints **Schema check passed** (exit 0). The server closes after each run. Your SQL stays in the Git-ignored `.attempts` folder.

<details>
<summary>First hint, after your attempt</summary>

The table name identifies the whole collection. Look for where you named the collection before you listed its individual fields.

<details>
<summary>Another hint, after a retry</summary>

Circle each column definition on paper. Commas separate neighboring definitions. Check the spot where the final definition meets the closing parenthesis.

</details>
</details>

**Teach back.** Explain what the two digit counts for `Accuracy` mean. If you kept five total digits but needed three fractional digits, what would change? Keep your prediction, first attempt, dated correction and any hint you used in your private notebook.

## Runtime and credits

The check uses Python 3.12+ and MySQL Community Server 8.4. On this Windows setup the portable server and client live under `%LOCALAPPDATA%\ebbifold\toolchains\mysql\`. For a fresh Windows setup, extract the official 8.4 Windows x86-64 ZIP into that directory, keeping its versioned folder, or put MySQL's `bin` directory on your PATH. The checker uses a temporary data directory and a local shared-memory connection. [MySQL Community Server downloads](https://dev.mysql.com/downloads/mysql/8.4.html)

The topic locator is WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 2 §2.3, chapter PDF p. 17. ChatGPT proposed the original AIModel scenario as independent practice. OpenAI Codex wrote the starter, hints and schema check on 2026-12-10. The learner authors the SQL, prediction and explanation. The check reads the column metadata documented in the [MySQL 8.4 Reference Manual](https://dev.mysql.com/doc/refman/8.4/en/information-schema-columns-table.html).
