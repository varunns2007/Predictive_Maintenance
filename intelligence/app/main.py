"""
TwinSense FastAPI Intelligence Service (Port 8000).
Handles ML anomaly detection, failure classification, SHAP explainability,
and (in Phases 5 & 6) NetworkX production graph analysis and SimPy what-if simulation.
"""

from typing import Any, Dict, List, Optional
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.ml_service import model_manager
from app.production_graph import analyze_production_line

app = FastAPI(
    title="TwinSense Industrial Intelligence Service",
    version="1.0.0",
    description="ML Predictive Maintenance, SHAP Explainability, NetworkX Bottleneck Analysis, and SimPy Simulation Engine",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class TelemetryInput(BaseModel):
    equipmentId: str
    equipmentType: str
    telemetry: Dict[str, Any]
    history: List[Dict[str, Any]] = Field(default_factory=list)


class ProductionAnalyzeRequest(BaseModel):
    machines: List[Dict[str, Any]]
    dependencies: List[Dict[str, Any]]
    windowSeconds: float = 3600.0
    qualityRatio: Optional[float] = 0.985


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "twinsense-intelligence",
        "modelsLoaded": list(model_manager.artifacts.keys()),
    }


@app.get("/models")
def list_models():
    return model_manager.get_registry()


@app.post("/ml/anomaly")
def ml_anomaly(req: TelemetryInput):
    return model_manager.detect_anomaly(req.equipmentType, req.telemetry)


@app.post("/ml/classify")
def ml_classify(req: TelemetryInput):
    return model_manager.classify_failure(req.equipmentType, req.telemetry)


@app.post("/ml/predict-horizon")
def ml_predict_horizon(req: TelemetryInput):
    history = req.history if req.history else [req.telemetry]
    return model_manager.predict_degradation_horizon(req.equipmentType, history)


@app.post("/ml/analyze-machine")
def ml_analyze_machine(req: TelemetryInput):
    anomaly = model_manager.detect_anomaly(req.equipmentType, req.telemetry)
    classification = model_manager.classify_failure(req.equipmentType, req.telemetry)
    history = req.history if req.history else [req.telemetry]
    horizon = model_manager.predict_degradation_horizon(req.equipmentType, history)

    if anomaly["status"] == "UNAVAILABLE" and classification["status"] == "UNAVAILABLE":
        return {
            "equipmentId": req.equipmentId,
            "equipmentType": req.equipmentType,
            "status": "UNAVAILABLE",
            "sourceType": "UNAVAILABLE",
            "reason": anomaly.get("reason"),
            "anomaly": anomaly,
            "classification": classification,
            "horizon": horizon,
        }

    return {
        "equipmentId": req.equipmentId,
        "equipmentType": req.equipmentType,
        "status": "AVAILABLE",
        "sourceType": "MODEL_DERIVED",
        "anomaly": anomaly,
        "classification": classification,
        "horizon": horizon,
    }


@app.post("/production/analyze")
def production_analyze(req: ProductionAnalyzeRequest):
    return analyze_production_line(
        machines=req.machines,
        dependencies=req.dependencies,
        window_seconds=req.windowSeconds,
        quality_ratio=req.qualityRatio,
    )
