"""Run with: python -m unittest"""
import random
import unittest

from learning import MIN_FILLS, MIN_TRIPS, FORMULA_MINUTES_PER_KM, predict_fuel, predict_trip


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


def fills(count, per_km, seed=2):
  rng = random.Random(seed)
  return [{"vehicle_id": v, "vehicle_type": "Heavy Truck", "distance_km": km, "load_kg": 0, "used": km * per_km[v] * rng.gauss(1, 0.03)}
          for v, km in ((rng.choice(list(per_km)), rng.uniform(200, 900)) for _ in range(count))]


FUEL = {"distance_km": 100, "vehicle_type": "Heavy Truck", "vehicle_id": None, "load_kg": 0}


class FuelTest(unittest.TestCase):
  def test_uses_the_formula_until_there_are_enough_fill_ups(self):
    r = predict_fuel(FUEL, fills(MIN_FILLS - 1, {"V-1": 0.3}))
    self.assertEqual((r["source"], r["trips"], r["used"]), ("formula", MIN_FILLS - 1, 22.0))

  def test_learns_what_these_trucks_really_use(self):
    r = predict_fuel(FUEL, fills(40, {"V-1": 0.3}))
    self.assertEqual(r["source"], "learned")
    self.assertAlmostEqual(r["used"], 30, delta=2)
    self.assertLess(r["error_percent"], 6)

  def test_tells_a_thirsty_truck_from_a_careful_one(self):
    history = fills(60, {"V-1": 0.36, "V-2": 0.26})
    self.assertGreater(predict_fuel({**FUEL, "vehicle_id": "V-1"}, history)["used"], predict_fuel({**FUEL, "vehicle_id": "V-2"}, history)["used"] * 1.2)

  def test_a_heavier_load_uses_more(self):
    history = fills(40, {"V-1": 0.3})
    self.assertGreater(predict_fuel({**FUEL, "load_kg": 10000}, history)["used"], predict_fuel(FUEL, history)["used"])


if __name__ == "__main__":
  unittest.main()
