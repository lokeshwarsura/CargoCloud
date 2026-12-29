"""Run with: python -m unittest"""
import random
import unittest

from learning import MIN_TRIPS, FORMULA_MINUTES_PER_KM, predict_trip


def trips(count, minutes_per_km, seed=1, noise=0.05):
  rng = random.Random(seed)
  out = []
  for _ in range(count):
    km, hour = rng.uniform(4, 60), rng.randrange(24)
    pace = minutes_per_km * (1.5 if 8 <= hour < 11 or 17 <= hour < 21 else 1.0)
    out.append({"distance_km": km, "minutes": km * pace * rng.gauss(1, noise), "vehicle_type": "Heavy Truck", "load_kg": 3000, "hour": hour, "weekday": rng.randrange(7)})
  return out


ASK = {"distance_km": 20, "traffic": "Moderate", "vehicle_type": "Heavy Truck", "load_kg": 3000, "hour": 13, "weekday": 2}


class LearningTest(unittest.TestCase):
  def test_uses_the_formula_until_there_are_enough_trips(self):
    r = predict_trip(ASK, trips(MIN_TRIPS - 1, 3.0))
    self.assertEqual((r["source"], r["trips"], r["minutes"]), ("formula", MIN_TRIPS - 1, 20 * FORMULA_MINUTES_PER_KM))

  def test_learns_how_long_this_fleet_really_takes(self):
    r = predict_trip(ASK, trips(80, 3.0))
    self.assertEqual(r["source"], "learned")
    self.assertAlmostEqual(r["minutes"], 60, delta=5)
    self.assertLess(r["error_minutes"], r["formula_error_minutes"])

  def test_learns_the_rush_hour(self):
    history = trips(120, 2.5)
    self.assertGreater(predict_trip({**ASK, "hour": 18}, history)["minutes"], predict_trip(ASK, history)["minutes"] * 1.25)

  def test_heavier_traffic_than_usual_takes_longer(self):
    history = trips(80, 3.0)
    self.assertGreater(predict_trip({**ASK, "traffic": "Heavy"}, history)["minutes"], predict_trip(ASK, history)["minutes"])

  def test_keeps_the_formula_when_learning_does_not_beat_it(self):
    history = trips(25, FORMULA_MINUTES_PER_KM, noise=0)
    for t in history:
      t["minutes"] = t["distance_km"] * FORMULA_MINUTES_PER_KM
    self.assertEqual(predict_trip(ASK, history)["source"], "formula")


if __name__ == "__main__":
  unittest.main()
