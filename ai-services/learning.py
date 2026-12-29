"""Learns how long trips really take from the trips this fleet has already driven.

The model is ridge regression on log(actual time / formula time). With few trips it stays
close to the formula, and each new trip pulls it towards what really happens on the road.
It trains on every request (a few milliseconds), so there is no model file to go stale.
"""
import numpy as np

FORMULA_MINUTES_PER_KM = 2.1
MIN_TRIPS = 20
# How much slower or faster than a usual day at that hour.
TRAFFIC = {"Light": 1.1 / 1.4, "Moderate": 1.0, "Heavy": 1.9 / 1.4}
TYPES = ["Heavy Truck", "Medium Truck", "Light Cargo Van", "Electric Delivery Van"]


def _features(trip: dict) -> list:
  hour = trip["hour"]
  return [
      1.0,
      np.log(trip["distance_km"] / 20),
      trip["load_kg"] / 10000,
      float(8 <= hour < 11),
      float(17 <= hour < 21),
      float(hour >= 22 or hour < 6),
      float(trip["weekday"] in (5, 6)),  # Monday is 0
      *[float(trip["vehicle_type"] == t) for t in TYPES],
  ]


def _fit(x: np.ndarray, y: np.ndarray, strength: float):
  """The weights, and what each trip's prediction would be had the model never seen that trip."""
  inverse = np.linalg.inv(x.T @ x + strength * np.eye(x.shape[1]))
  weights = inverse @ x.T @ y
  leverage = np.sum((x @ inverse) * x, axis=1)
  return weights, y - (y - x @ weights) / (1 - leverage)


def predict_trip(trip: dict, history: list) -> dict:
  formula = trip["distance_km"] * FORMULA_MINUTES_PER_KM
  result = {"minutes": formula, "source": "formula", "trips": len(history), "needed": MIN_TRIPS, "error_minutes": None, "formula_error_minutes": None}

  if len(history) >= MIN_TRIPS:
    actual = np.array([t["minutes"] for t in history])
    base = np.array([t["distance_km"] for t in history]) * FORMULA_MINUTES_PER_KM
    x, y = np.array([_features(t) for t in history]), np.log(actual / base)
    error = lambda unseen: float(np.mean(np.abs(base * np.exp(unseen) - actual)))
    weights, unseen = min((_fit(x, y, s) for s in (0.3, 1.0, 3.0, 10.0)), key=lambda fit: error(fit[1]))
    result["error_minutes"] = round(error(unseen), 1)
    result["formula_error_minutes"] = round(float(np.mean(np.abs(base - actual))), 1)
    # Learning has to earn its place on trips it has not seen.
    if result["error_minutes"] < result["formula_error_minutes"]:
      low, high = y.min(), y.max()  # never further from the formula than any real trip was
      result.update(source="learned", minutes=formula * float(np.exp(np.clip(np.dot(_features(trip), weights), low, high))))

  result["minutes"] = max(1, round(result["minutes"] * TRAFFIC[trip["traffic"]]))
  return result
