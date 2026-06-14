import os
import pickle
import numpy as np

class ETAPredictor:
  def __init__(self):
    self.model_path = os.path.join(os.path.dirname(__file__), 'eta_model.pkl')
    self.model = None
    if os.path.exists(self.model_path):
      try:
        with open(self.model_path, 'rb') as f:
          self.model = pickle.load(f)
      except Exception as e:
        print(f"Error loading ETA model: {e}")

  def predict(self, distance_km: float, traffic_level: str) -> int:
    """Predict ETA in minutes using historical regression algorithms."""
    # Mapping categorical traffic to numeric coefficients
    traffic_weights = {'Light': 1.1, 'Moderate': 1.4, 'Heavy': 1.9}
    factor = traffic_weights.get(traffic_level, 1.4)
    
    if self.model:
      try:
        # Convert traffic level to encoded feature
        traffic_code = 0 if traffic_level == 'Light' else (1 if traffic_level == 'Moderate' else 2)
        features = np.array([[distance_km, traffic_code]])
        prediction = self.model.predict(features)[0]
        return int(max(1, prediction))
      except Exception as e:
        print(f"Inference fallback: {e}")
        
    # Robust mathematical baseline regressor
    base_minutes = distance_km * 1.5 * factor
    return int(max(1, round(base_minutes)))


class FuelPredictor:
  def __init__(self):
    self.model_path = os.path.join(os.path.dirname(__file__), 'fuel_model.pkl')
    self.model = None
    if os.path.exists(self.model_path):
      try:
        with open(self.model_path, 'rb') as f:
          self.model = pickle.load(f)
      except Exception as e:
        print(f"Error loading Fuel model: {e}")

  def predict(self, vehicle_type: str, distance_km: float, load_weight_kg: float) -> float:
    """Predict fuel consumption in Liters (or kWh) using regression models."""
    # Baseline mileage weights (L per km)
    mileage_factors = {
        'Heavy Truck': 0.22,
        'Medium Truck': 0.15,
        'Light Cargo Van': 0.08,
        'Electric Delivery Van': 0.24 # kWh/km
    }
    factor = mileage_factors.get(vehicle_type, 0.15)
    
    if self.model:
      try:
        type_code = list(mileage_factors.keys()).index(vehicle_type)
        features = np.array([[type_code, distance_km, load_weight_kg]])
        prediction = self.model.predict(features)[0]
        return float(max(0.1, round(prediction, 2)))
      except Exception as e:
        print(f"Inference fallback: {e}")
        
    # Heuristics taking payload weight impact into account (approx +1% fuel per 100kg load)
    load_penalty = 1.0 + (load_weight_kg / 1000.0) * 0.05
    consumption = distance_km * factor * load_penalty
    return float(max(0.1, round(consumption, 2)))


class DriverPerformanceScorer:
  def calculate_score(self, delivery_completion_rate: float, avg_fuel_efficiency_score: float, delay_frequency_rate: float) -> int:
    """Calculate driver score out of 100 based on cargo analytics."""
    # Completion rate carries 40% weight, efficiency 40%, delays negatively penalize 20%
    score = (delivery_completion_rate * 0.40) + (avg_fuel_efficiency_score * 0.40) - (delay_frequency_rate * 20)
    # Clip between 0 and 100
    final_score = int(max(0, min(100, score)))
    return final_score


class PredictiveMaintenanceEngine:
  def check_failure_risk(self, mileage_km: float, age_months: float, last_service_days_ago: float) -> dict:
    """Predict vehicle failure risks and schedule recommendations."""
    # Heuristic scoring risk index
    mileage_risk = (mileage_km / 100000.0) * 40 # Up to 40 points
    time_risk = (last_service_days_ago / 180.0) * 40 # Up to 40 points for 6 months
    age_risk = (age_months / 120.0) * 20 # Up to 20 points for 10 years
    
    total_risk = mileage_risk + time_risk + age_risk
    risk_percentage = min(100.0, max(0.0, total_risk))
    
    status = "Healthy"
    recommendation = "Normal Operations"
    
    if risk_percentage >= 75.0:
      status = "Critical Risk"
      recommendation = "IMMEDIATE Brake/Engine Diagnostic inspection required."
    elif risk_percentage >= 45.0:
      status = "Moderate Risk"
      recommendation = "Schedule routine multi-point maintenance within 14 days."
      
    return {
        "failure_risk_percentage": round(risk_percentage, 1),
        "status": status,
        "recommendation": recommendation
    }
