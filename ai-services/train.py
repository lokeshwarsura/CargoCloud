# Script to train Scikit-Learn Models for CargoCloud Telemetry
import pickle
import numpy as np
from sklearn.linear_model import LinearRegression

def train_eta_model():
  print("Generating synthetic ETA logs dataset...")
  # Features: [distance_km, traffic_code (0:Light, 1:Mod, 2:Heavy)]
  # Target: minutes
  X = []
  y = []
  
  for dist in np.linspace(1, 150, 500):
    for traffic in [0, 1, 2]:
      X.append([dist, traffic])
      # Heuristic target: time = distance * 1.3 + traffic * (distance * 0.4) + noise
      multiplier = 1.2 + (traffic * 0.35)
      minutes = dist * multiplier + np.random.normal(0, 1)
      y.append(max(2, minutes))
      
  X = np.array(X)
  y = np.array(y)
  
  model = LinearRegression()
  model.fit(X, y)
  
  with open('eta_model.pkl', 'wb') as f:
    pickle.dump(model, f)
  print("ETA Regressor successfully trained and saved as eta_model.pkl")


def train_fuel_model():
  print("Generating synthetic Fuel usage logs dataset...")
  # Features: [vehicle_type_code (0:Heavy, 1:Medium, 2:Light, 3:EV-Van), distance_km, load_weight_kg]
  # Target: Liters/kWh consumed
  X = []
  y = []
  
  # vehicle types mapping indices: Heavy: 0.22, Medium: 0.15, Light: 0.08, Electric: 0.24
  consumption_constants = [0.22, 0.15, 0.08, 0.24]
  
  for v_idx, base_factor in enumerate(consumption_constants):
    for dist in np.linspace(5, 200, 300):
      for load in np.linspace(0, 10000, 5):
        X.append([v_idx, dist, load])
        # Fuel consumed = distance * factor * (1 + load/10000 * 0.12) + noise
        usage = dist * base_factor * (1.0 + (load / 10000.0) * 0.12) + np.random.normal(0, 0.2)
        y.append(max(0.1, usage))
        
  X = np.array(X)
  y = np.array(y)
  
  model = LinearRegression()
  model.fit(X, y)
  
  with open('fuel_model.pkl', 'wb') as f:
    pickle.dump(model, f)
  print("Fuel Consumption Regressor successfully trained and saved as fuel_model.pkl")

if __name__ == '__main__':
  train_eta_model()
  train_fuel_model()
