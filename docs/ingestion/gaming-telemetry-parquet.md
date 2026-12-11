# Reproduce the gaming telemetry sample

This optional ingestion workflow projects four fields from the first four rows of the pinned 2,000-row Parquet shard. Codex inspected the Arrow schema and those rows on December 9, 2026. The [D426 MySQL exercise](../../subjects/data/data-management-foundations/enrichment/gaming-telemetry/README.md) uses an independent synthetic sample and records the upstream sources and license.

From the repository root, run these PowerShell commands. The download is under `.attempts/gaming-telemetry/`, which Git ignores.

```powershell
New-Item -ItemType Directory -Force .attempts/gaming-telemetry | Out-Null
Invoke-WebRequest 'https://huggingface.co/datasets/rmems/gaming-telemetry/resolve/66b5713ec49a90b82d0faecdeba610657f53c0bc/cod_mw2/train-0001.parquet' -OutFile .attempts/gaming-telemetry/train-0001.parquet
uv run --isolated --with pyarrow==22.0.0 --python 3.12 python scripts/import_gaming_telemetry.py .attempts/gaming-telemetry/train-0001.parquet .attempts/gaming-telemetry/measured.sqlite3
python -m sqlite3 .attempts/gaming-telemetry/measured.sqlite3
```

Predict the join count and the number of known CPU readings. Write a second query in the shell to aggregate GPU power by session. Codex verified that the pinned four rows all belonged to one session, all four GPU samples were 75,568 mW and all CPU package power values were missing. Compare your measured result with the synthetic exercise, where one CPU observation is known. The loader checks the shard SHA-256 before projecting columns.
