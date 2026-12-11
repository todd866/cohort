"""Run enrichment contracts with their own tables and preserve any previous measured data."""
from contextlib import closing, redirect_stdout
from importlib.util import module_from_spec, spec_from_file_location
from io import StringIO
import json
from pathlib import Path
import sqlite3
import tempfile
import unittest
from unittest.mock import Mock

ENRICHMENT = Path(__file__).resolve().parents[1] / "enrichment"
MODULE = spec_from_file_location("ebbifold_dataset_fixtures", ENRICHMENT / "datasets.py")
datasets = module_from_spec(MODULE)
MODULE.loader.exec_module(datasets)

LOADER = spec_from_file_location(
    "import_gaming_telemetry",
    Path(__file__).resolve().parents[4] / "scripts/import_gaming_telemetry.py",
)
telemetry = module_from_spec(LOADER)
LOADER.loader.exec_module(telemetry)


class EnrichmentContracts(unittest.TestCase):
    def test_enrichment_entry_points(self):
        cases = sorted(ENRICHMENT.rglob("sql/contract.json"))
        self.assertTrue(cases)
        for contract in cases:
            with self.subTest(contract=contract.parent.parent.name):
                spec = json.loads(contract.read_text(encoding="utf-8"))
                starter = contract.with_name("starter.sql").read_text(encoding="utf-8")
                with closing(sqlite3.connect(":memory:")) as database, redirect_stdout(StringIO()):
                    datasets.build(spec["fixture"], database)
                    self.assertEqual(datasets.preview(database, spec["preview"]), 0)
                    self.assertEqual(datasets.check(database, spec, starter), 2)
                    self.assertEqual(datasets.check(database, spec, "SELECT -1"), 1)

    def test_backup_failure_can_be_retried_and_existing_data_survives(self):
        with tempfile.TemporaryDirectory() as directory, closing(sqlite3.connect(":memory:")) as source:
            target = Path(directory) / "measured.sqlite3"
            failure = Mock()
            failure.backup.side_effect = sqlite3.OperationalError("write interrupted")
            with self.assertRaises(sqlite3.OperationalError):
                telemetry.save_measured(failure, target)
            self.assertEqual(list(target.parent.iterdir()), [])
            source.execute("CREATE TABLE marker(id INTEGER)")
            telemetry.save_measured(source, target)
            with self.assertRaises(FileExistsError):
                telemetry.save_measured(source, target)
            with closing(sqlite3.connect(target)) as saved:
                self.assertEqual(saved.execute("SELECT count(*) FROM marker").fetchone(), (0,))
            self.assertEqual(list(target.parent.iterdir()), [target])
