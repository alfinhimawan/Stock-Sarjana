"""W5 Training & evaluation pipeline for chicken usage forecasting."""

from __future__ import annotations

from pathlib import Path
import sys
import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor, HistGradientBoostingRegressor
from sklearn.metrics import mean_absolute_error, root_mean_squared_error
from sklearn.neural_network import MLPRegressor
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

# Allow importing app.services.calendar_features when run as a script
AI_SERVICE_ROOT = Path(__file__).resolve().parent.parent
if str(AI_SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(AI_SERVICE_ROOT))

from app.services.calendar_features import SAFE_FEATURE_NAMES

DEFAULT_CSV_PATH = (
    AI_SERVICE_ROOT.parent / "data-science" / "data" / "processed" / "pemakaian_ayam_harian.csv"
)
DEFAULT_ARTIFACT_PATH = AI_SERVICE_ROOT / "artifacts" / "forecast_model.joblib"


def postprocess_predictions(preds: np.ndarray, hari_ke: np.ndarray) -> np.ndarray:
    """Clip predictions to >= 0 and force Sunday (hari_ke == 6) to 0."""
    clipped = np.clip(preds, 0.0, None)
    return np.where(hari_ke == 6, 0.0, clipped)


def evaluate_model(y_true: np.ndarray, y_pred: np.ndarray) -> dict[str, float]:
    """Compute MAE and RMSE."""
    return {
        "mae": round(float(mean_absolute_error(y_true, y_pred)), 3),
        "rmse": round(float(root_mean_squared_error(y_true, y_pred)), 3),
    }


def train_and_select(
    csv_path: Path = DEFAULT_CSV_PATH,
    artifact_path: Path = DEFAULT_ARTIFACT_PATH,
) -> dict:
    """Train candidate models on train+val, evaluate on test, and export the best model."""
    df = pd.read_csv(csv_path)
    df["tanggal"] = pd.to_datetime(df["tanggal"])
    df = df.sort_values("tanggal").reset_index(drop=True)

    train_val = df[df["split_set"].isin(["train", "val"])].copy()
    test = df[df["split_set"] == "test"].copy()

    X_train = train_val[SAFE_FEATURE_NAMES].to_numpy(dtype=float)
    y_train = train_val["pemakaian_ayam"].to_numpy(dtype=float)

    X_test = test[SAFE_FEATURE_NAMES].to_numpy(dtype=float)
    y_test = test["pemakaian_ayam"].to_numpy(dtype=float)
    hari_test = test["hari_ke"].to_numpy(dtype=int)

    # 1. Baseline DS (baseline_dow_recent28)
    baseline_pred = postprocess_predictions(
        test["baseline_dow_recent28"].to_numpy(dtype=float), hari_test
    )
    results = {"baseline_dow_recent28": evaluate_model(y_test, baseline_pred)}

    # 2. Candidate models
    candidates = {
        "random_forest": RandomForestRegressor(
            n_estimators=300,
            max_depth=10,
            min_samples_leaf=3,
            random_state=42,
            n_jobs=-1,
        ),
        "hist_gradient_boosting": HistGradientBoostingRegressor(
            max_iter=200,
            max_depth=5,
            learning_rate=0.05,
            random_state=42,
        ),
        "mlp_neural_net": Pipeline(
            [
                ("scaler", StandardScaler()),
                (
                    "mlp",
                    MLPRegressor(
                        hidden_layer_sizes=(64, 32),
                        max_iter=600,
                        random_state=42,
                        early_stopping=True,
                    ),
                ),
            ]
        ),
    }

    best_name = ""
    best_model = None
    best_mae = float("inf")

    for name, model in candidates.items():
        model.fit(X_train, y_train)
        raw_pred = model.predict(X_test)
        pred = postprocess_predictions(raw_pred, hari_test)
        metrics = evaluate_model(y_test, pred)
        results[name] = metrics
        if metrics["mae"] < best_mae:
            best_mae = metrics["mae"]
            best_name = name
            best_model = model

    artifact_path.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "model": best_model,
        "model_name": best_name,
        "model_version": "1.0.0",
        "feature_names": SAFE_FEATURE_NAMES,
        "test_metrics": results,
    }
    joblib.dump(payload, artifact_path)

    print("=== Evaluation on Test Split (2026-10-01 .. 2026-12-01) ===")
    for name, m in results.items():
        marker = " <-- SELECTED" if name == best_name else ""
        print(f"  {name:24s} | MAE: {m['mae']:7.3f} | RMSE: {m['rmse']:7.3f}{marker}")
    print(f"Saved artifact to: {artifact_path}")
    return payload


if __name__ == "__main__":
    train_and_select()
