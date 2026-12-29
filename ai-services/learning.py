"""Learns driving times and fuel use from what this fleet has already done.

Both models are ridge regression on log(actual / formula). With little data they stay close
to the formula, and each new trip or fill-up pulls them towards what really happens.
They train on every request (a few milliseconds), so there is no model file to go stale.
"""
import numpy as np

FORMULA_MINUTES_PER_KM = 2.1
MIN_TRIPS = 20
# How much slower or faster than a usual day at that hour.
TRAFFIC = {"Light": 1.1 / 1.4, "Moderate": 1.0, "Heavy": 1.9 / 1.4}

# Litres, or kWh for electric vans, per km with no load.
FORMULA_FUEL_PER_KM = {"Heavy Truck": 0.22, "Medium Truck": 0.15, "Light Cargo Van": 0.08, "Electric Delivery Van": 0.24}
MIN_FILLS = 10


def _learn(formula: float, ask: list, rows: list, base: np.ndarray, actual: np.ndarray, needed: int):
  """The formula corrected by what was learned, or the formula itself when that is not better.

  Returns (value, source, learned errors, formula errors); the errors are for trips the model had not seen.
  """
  if len(actual) < needed:
    return formula, "formula", None, None
  x, y = np.array(rows), np.log(actual / base)
  best = None
  for strength in (0.3, 1.0, 3.0, 10.0):
    inverse = np.linalg.inv(x.T @ x + strength * np.eye(x.shape[1]))
    weights = inverse @ x.T @ y
    leverage = np.sum((x @ inverse) * x, axis=1)
    # Leave-one-out: what each prediction would be had the model never seen that row.
    unseen = y - (y - x @ weights) / (1 - leverage)
    errors = np.abs(base * np.exp(unseen) - actual)
    if best is None or errors.mean() < best[0].mean():
      best = errors, weights
  errors, weights = best
  formula_errors = np.abs(base - actual)
  # Learning has to earn its place on data it has not seen.
  if errors.mean() >= formula_errors.mean():
    return formula, "formula", errors, formula_errors
  # Never further from the formula than any real trip was.
  correction = np.clip(np.dot(ask, weights), y.min(), y.max())
  return formula * float(np.exp(correction)), "learned", errors, formula_errors


def predict_trip(trip: dict, history: list) -> dict:
  """Driving minutes for a trip."""
  def features(t):
    return [
        1.0,
        np.log(t["distance_km"] / 20),
        t["load_kg"] / 10000,
        float(8 <= t["hour"] < 11),
        float(17 <= t["hour"] < 21),
        float(t["hour"] >= 22 or t["hour"] < 6),
        float(t["weekday"] in (5, 6)),  # Monday is 0
        *[float(t["vehicle_type"] == name) for name in FORMULA_FUEL_PER_KM],
    ]

  base = np.array([t["distance_km"] * FORMULA_MINUTES_PER_KM for t in history])
  actual = np.array([t["minutes"] for t in history])
  minutes, source, errors, formula_errors = _learn(
      trip["distance_km"] * FORMULA_MINUTES_PER_KM, features(trip), [features(t) for t in history], base, actual, MIN_TRIPS)
  return {
      "minutes": max(1, round(minutes * TRAFFIC[trip["traffic"]])), "source": source, "trips": len(history), "needed": MIN_TRIPS,
      "error_minutes": None if errors is None else round(float(errors.mean()), 1),
      "formula_error_minutes": None if errors is None else round(float(formula_errors.mean()), 1),
  }


def predict_fuel(trip: dict, history: list) -> dict:
  """Fuel for a trip. `history` holds distances driven between two full tanks."""
  trucks = sorted({t["vehicle_id"] for t in history})

  def formula(t):
    return t["distance_km"] * FORMULA_FUEL_PER_KM.get(t["vehicle_type"], 0.15) * (1 + t["load_kg"] / 1000 * 0.05)

  def features(t):
    return [1.0, *[float(t["vehicle_type"] == name) for name in FORMULA_FUEL_PER_KM], *[float(t["vehicle_id"] == v) for v in trucks]]

  actual = np.array([t["used"] for t in history])
  used, source, errors, _ = _learn(formula(trip), features(trip), [features(t) for t in history], np.array([formula(t) for t in history]), actual, MIN_FILLS)
  return {
      "used": round(max(0.1, used), 1), "source": source, "trips": len(history), "needed": MIN_FILLS,
      "error_percent": None if errors is None else round(float((errors / actual).mean()) * 100, 1),
  }
