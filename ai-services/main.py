from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import Optional
from predictors import ETAPredictor, FuelPredictor, DriverPerformanceScorer, PredictiveMaintenanceEngine

app = FastAPI(
    title="CargoCloud AI Predictions & Analytics Services",
    version="1.0.0",
    description="Microservices API exposing Scikit-Learn predictions for logistics."
)

# CORS Setup for React calls
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize Predictors
eta_predictor = ETAPredictor()
fuel_predictor = FuelPredictor()
driver_scorer = DriverPerformanceScorer()
maintenance_engine = PredictiveMaintenanceEngine()

# -------------------------------------------------------------
# Input/Output Schema Models
# -------------------------------------------------------------
class ETARequest(BaseModel):
  distance_km: float = Field(..., gt=0, description="Route distance in km")
  traffic_conditions: str = Field(..., description="Traffic level: Light, Moderate, Heavy")

class ETAResponse(BaseModel):
  predicted_arrival_time_minutes: int

class FuelRequest(BaseModel):
  vehicle_type: str = Field(..., description="Vehicle type (Heavy Truck, Medium Truck, Light Cargo Van, Electric Delivery Van)")
  distance_km: float = Field(..., gt=0)
  load_weight_kg: float = Field(..., ge=0)

class FuelResponse(BaseModel):
  expected_fuel_consumption: float

class DriverScoreRequest(BaseModel):
  delivery_completion_rate: float = Field(..., ge=0, le=100)
  avg_fuel_efficiency_score: float = Field(..., ge=0, le=100)
  delay_frequency_rate: float = Field(..., ge=0, le=1) # percentage of late dispatches (0.0 to 1.0)

class DriverScoreResponse(BaseModel):
  driver_score: int

class MaintenanceRequest(BaseModel):
  mileage_km: float = Field(..., ge=0)
  age_months: float = Field(..., ge=0)
  last_service_days_ago: float = Field(..., ge=0)

class MaintenanceResponse(BaseModel):
  failure_risk_percentage: float
  status: str
  recommendation: str

# -------------------------------------------------------------
# Endpoints
# -------------------------------------------------------------
@app.get("/")
def read_root():
  return {"status": "online", "api": "CargoCloud AI Services"}

@app.post("/predict/eta", response_model=ETAResponse)
def predict_eta(payload: ETARequest):
  try:
    eta = eta_predictor.predict(payload.distance_km, payload.traffic_conditions)
    return ETAResponse(predicted_arrival_time_minutes=eta)
  except Exception as e:
    raise HTTPException(status_code=500, detail=str(e))

@app.post("/predict/fuel", response_model=FuelResponse)
def predict_fuel(payload: FuelRequest):
  try:
    consumption = fuel_predictor.predict(payload.vehicle_type, payload.distance_km, payload.load_weight_kg)
    return FuelResponse(expected_fuel_consumption=consumption)
  except Exception as e:
    raise HTTPException(status_code=500, detail=str(e))

@app.post("/score/driver", response_model=DriverScoreResponse)
def score_driver(payload: DriverScoreRequest):
  try:
    score = driver_scorer.calculate_score(
        payload.delivery_completion_rate,
        payload.avg_fuel_efficiency_score,
        payload.delay_frequency_rate
    )
    return DriverScoreResponse(driver_score=score)
  except Exception as e:
    raise HTTPException(status_code=500, detail=str(e))

@app.post("/predict/maintenance", response_model=MaintenanceResponse)
def predict_maintenance(payload: MaintenanceRequest):
  try:
    risk_report = maintenance_engine.check_failure_risk(
        payload.mileage_km,
        payload.age_months,
        payload.last_service_days_ago
    )
    return MaintenanceResponse(**risk_report)
  except Exception as e:
    raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
  import uvicorn
  uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
