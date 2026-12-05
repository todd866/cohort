"""Deterministic contract tests for the casino mathematics lab.

Expected values are computed here directly from the mathematical definitions
so the tests stay independent of any implementation. Unimplemented learner
functions skip; wrong implementations fail.
"""
import importlib.util
import unittest
from pathlib import Path

LAB_ROOT = Path(__file__).resolve().parents[1]
PROJECT = LAB_ROOT / "projects" / "casino"


def _load(name):
    spec = importlib.util.spec_from_file_location(name, PROJECT / f"{name}.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


starter = _load("starter")
fixtures = _load("fixtures")
sportsbook = _load("sportsbook_starter")
prediction = _load("prediction_market_starter")
behavioral = _load("behavioral_risk_starter")


class SkipMixin:
    def run_learner(self, function, *args, **kwargs):
        try:
            return function(*args, **kwargs)
        except NotImplementedError:
            self.skipTest("implement this function in the project starter")


class CoreCasinoTests(SkipMixin, unittest.TestCase):
    def test_expected_value_fair_coinflip(self):
        ev = self.run_learner(starter.expected_value, fixtures.COINFLIP_FAIR["payouts"])
        self.assertAlmostEqual(ev, 0.0, places=12)

    def test_expected_value_emberwheel(self):
        ev = self.run_learner(starter.expected_value, fixtures.EMBERWHEEL_STRAIGHT_UP["payouts"])
        # 35 * (1/38) - 1 * (37/38) = -2/38
        self.assertAlmostEqual(ev, -2.0 / 38.0, places=12)

    def test_house_edge(self):
        edge = self.run_learner(starter.house_edge, fixtures.EMBERWHEEL_STRAIGHT_UP["payouts"])
        self.assertAlmostEqual(edge, 2.0 / 38.0, places=12)
        fair_edge = self.run_learner(starter.house_edge, fixtures.COINFLIP_FAIR["payouts"])
        self.assertAlmostEqual(fair_edge, 0.0, places=12)

    def test_payout_variance(self):
        var = self.run_learner(starter.payout_variance, fixtures.EMBERWHEEL_STRAIGHT_UP["payouts"])
        mean = -2.0 / 38.0
        e_xsq = 35.0**2 * (1.0 / 38.0) + 1.0 * (37.0 / 38.0)
        self.assertAlmostEqual(var, e_xsq - mean**2, places=9)
        fair_var = self.run_learner(starter.payout_variance, fixtures.COINFLIP_FAIR["payouts"])
        self.assertAlmostEqual(fair_var, 1.0, places=12)

    def test_random_walk_scripted(self):
        walk = self.run_learner(
            starter.random_walk, iter(fixtures.SCRIPTED_STREAM), 100.0, 5.0
        )
        self.assertEqual(walk, [100.0, 105.0, 100.0, 105.0, 110.0, 105.0, 100.0, 105.0, 100.0])

    def test_random_walk_stops_at_ruin(self):
        walk = self.run_learner(
            starter.random_walk, iter(fixtures.RUIN_STREAM), 6.0, 1.0
        )
        self.assertEqual(walk, [6.0, 5.0, 4.0, 3.0, 2.0, 1.0, 2.0, 3.0, 2.0, 1.0, 0.0])

    def test_drawdown_series_and_max(self):
        series = [100.0, 105.0, 100.0, 105.0, 110.0, 105.0, 100.0, 105.0, 100.0]
        dd = self.run_learner(starter.drawdown_series, series)
        self.assertEqual(dd, [0.0, 0.0, 5.0, 0.0, 0.0, 5.0, 10.0, 5.0, 10.0])
        self.assertEqual(self.run_learner(starter.max_drawdown, series), 10.0)

    def test_gambler_ruin_fair(self):
        prob = self.run_learner(starter.gambler_ruin_probability, 0.5, 5, 10)
        self.assertAlmostEqual(prob, 0.5, places=12)

    def test_gambler_ruin_unfair(self):
        prob = self.run_learner(starter.gambler_ruin_probability, 0.4, 9, 10)
        q_over_p = 0.6 / 0.4
        # ruin probability: ((q/p)^i - (q/p)^N) / (1 - (q/p)^N)
        # — equivalently 1 - P(reaching target); the win formula
        # (1-(q/p)^i)/(1-(q/p)^N) is the complement, NOT ruin.
        expected = (q_over_p**9 - q_over_p**10) / (1.0 - q_over_p**10)
        self.assertAlmostEqual(prob, expected, places=9)
        # cross-check: ruin + win must sum to 1
        win = (1.0 - q_over_p**9) / (1.0 - q_over_p**10)
        self.assertAlmostEqual(expected + win, 1.0, places=12)

    def test_gambler_ruin_boundaries(self):
        self.assertAlmostEqual(
            self.run_learner(starter.gambler_ruin_probability, 0.4, 0, 10), 1.0, places=12
        )
        self.assertAlmostEqual(
            self.run_learner(starter.gambler_ruin_probability, 0.4, 10, 10), 0.0, places=12
        )


class ScaffoldModuleTests(SkipMixin, unittest.TestCase):
    """Thin contracts for the later modules — full contracts arrive when the
    modules are built out. These pin the intended semantics early."""

    def test_implied_probability(self):
        self.assertAlmostEqual(
            self.run_learner(sportsbook.implied_probability, 2.0), 0.5, places=12
        )

    def test_bookmaker_margin(self):
        margin = self.run_learner(sportsbook.bookmaker_margin, [1.9, 1.9])
        self.assertAlmostEqual(margin, 2.0 / 1.9 - 1.0, places=9)

    def test_settle_back_bet(self):
        self.assertAlmostEqual(
            self.run_learner(sportsbook.settle_back_bet, 10.0, 2.5, True), 15.0, places=12
        )
        self.assertAlmostEqual(
            self.run_learner(sportsbook.settle_back_bet, 10.0, 2.5, False), -10.0, places=12
        )

    def test_prediction_market_scaffold(self):
        self.assertAlmostEqual(
            self.run_learner(prediction.contract_implied_probability, 0.65), 0.65, places=12
        )
        self.assertAlmostEqual(
            self.run_learner(prediction.trading_fee, 100.0, 0.02), 2.0, places=12
        )
        self.assertAlmostEqual(
            self.run_learner(prediction.settlement_value, 10.0, True), 10.0, places=12
        )
        self.assertAlmostEqual(
            self.run_learner(prediction.settlement_value, 10.0, False), 0.0, places=12
        )

    def test_behavioral_risk_scaffold(self):
        stream = [(+1.0, 0), (-1.0, 1), (-1.0, 3), (-1.0, 1), (+1.0, 0)]
        self.assertEqual(self.run_learner(behavioral.near_miss_count, stream, 1), 2)
        self.assertEqual(self.run_learner(behavioral.near_miss_count, stream, 3), 3)
        bankroll = [100.0, 95.0, 90.0, 95.0]
        wagers = [5.0, 5.0, 10.0, 10.0]
        self.assertEqual(
            self.run_learner(behavioral.loss_chasing_markers, bankroll, wagers), [1]
        )


if __name__ == "__main__":
    unittest.main()
