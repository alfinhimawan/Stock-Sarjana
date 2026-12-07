"""W5 Training, hyperparameter tuning, and RF vs LSTM evaluation pipeline for chicken usage forecasting."""

from __future__ import annotations

import json
import os
from pathlib import Path
import random
import sys
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor, RandomForestRegressor
from sklearn.metrics import mean_absolute_error, root_mean_squared_error
from sklearn.model_selection import RandomizedSearchCV, TimeSeriesSplit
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
DEFAULT_EVAL_PATH = AI_SERVICE_ROOT / "training" / "evaluation_results.json"

SEED = 42
LSTM_LOOKBACK = 14


def set_deterministic_seeds(seed: int = SEED) -> None:
    """Fix Python, NumPy, and deep learning seeds for reproducibility."""
    os.environ["PYTHONHASHSEED"] = str(seed)
    random.seed(seed)
    np.random.seed(seed)


def postprocess_predictions(preds: np.ndarray, hari_ke: np.ndarray) -> np.ndarray:
    """Clip predictions to >= 0 and force Sunday (hari_ke == 6) to 0."""
    clipped = np.clip(preds, 0.0, None)
    return np.where(hari_ke == 6, 0.0, clipped)


def evaluate_model(
    y_true: np.ndarray,
    y_pred: np.ndarray,
    hari_ke: np.ndarray,
) -> dict[str, float]:
    """Compute MAE, RMSE, minimum prediction, and Sunday max prediction."""
    sunday_preds = y_pred[hari_ke == 6]
    return {
        "mae": round(float(mean_absolute_error(y_true, y_pred)), 3),
        "rmse": round(float(root_mean_squared_error(y_true, y_pred)), 3),
        "min_pred": round(float(np.min(y_pred)), 3),
        "sunday_max_pred": round(float(np.max(sunday_preds)) if len(sunday_preds) else 0.0, 3),
    }


def _build_sequences(
    X_scaled: np.ndarray,
    y_values: np.ndarray,
    start_idx: int,
    end_idx: int,
    lookback: int,
) -> tuple[np.ndarray, np.ndarray]:
    """Build chronological sliding-window sequences ending at indices [start_idx, end_idx)."""
    X_seq, y_seq = [], []
    for idx in range(start_idx, end_idx):
        if idx - lookback + 1 < 0:
            continue
        X_seq.append(X_scaled[idx - lookback + 1 : idx + 1])
        y_seq.append(y_values[idx])
    return np.asarray(X_seq, dtype=np.float32), np.asarray(y_seq, dtype=np.float32)


def train_predict_lstm(
    X_all: np.ndarray,
    y_all: np.ndarray,
    n_train_val: int,
    lookback: int = LSTM_LOOKBACK,
) -> tuple[np.ndarray, dict[str, Any]]:
    """Train LSTM using strict chronological split (zero data leakage) and return test predictions."""
    set_deterministic_seeds(SEED)

    scaler = StandardScaler()
    scaler.fit(X_all[:n_train_val])
    X_scaled = scaler.transform(X_all)

    X_tv_seq, y_tv_seq = _build_sequences(X_scaled, y_all, lookback - 1, n_train_val, lookback)
    X_test_seq, _ = _build_sequences(X_scaled, y_all, n_train_val, len(X_all), lookback)

    val_size = max(1, int(len(X_tv_seq) * 0.15))
    X_tr, y_tr = X_tv_seq[:-val_size], y_tv_seq[:-val_size]
    X_val, y_val = X_tv_seq[-val_size:], y_tv_seq[-val_size:]

    try:
        os.environ["TF_CPP_MIN_LOG_LEVEL"] = "2"
        import tensorflow as tf

        tf.keras.utils.set_random_seed(SEED)
        model = tf.keras.Sequential(
            [
                tf.keras.layers.Input(shape=(lookback, X_all.shape[1])),
                tf.keras.layers.LSTM(64),
                tf.keras.layers.Dropout(0.2),
                tf.keras.layers.Dense(32, activation="relu"),
                tf.keras.layers.Dense(1),
            ]
        )
        model.compile(
            optimizer=tf.keras.optimizers.Adam(learning_rate=1e-3),
            loss="mae",
        )
        early_stop = tf.keras.callbacks.EarlyStopping(
            monitor="val_loss",
            patience=12,
            restore_best_weights=True,
        )
        history = model.fit(
            X_tr,
            y_tr,
            validation_data=(X_val, y_val),
            epochs=80,
            batch_size=32,
            callbacks=[early_stop],
            verbose=0,
        )
        raw_preds = model.predict(X_test_seq, verbose=0).reshape(-1)
        meta = {
            "framework": f"tensorflow-{tf.__version__}",
            "lookback": lookback,
            "epochs_ran": len(history.history["loss"]),
            "best_val_mae": round(float(min(history.history["val_loss"])), 3),
        }
        return raw_preds, meta
    except ImportError:
        import torch
        import torch.nn as nn

        torch.manual_seed(SEED)

        class LSTMRegressor(nn.Module):
            def __init__(self, n_features: int) -> None:
                super().__init__()
                self.lstm = nn.LSTM(n_features, 64, batch_first=True)
                self.drop = nn.Dropout(0.2)
                self.fc1 = nn.Linear(64, 32)
                self.relu = nn.ReLU()
                self.fc2 = nn.Linear(32, 1)

            def forward(self, x: torch.Tensor) -> torch.Tensor:
                out, _ = self.lstm(x)
                out = self.drop(out[:, -1, :])
                return self.fc2(self.relu(self.fc1(out))).squeeze(-1)

        net = LSTMRegressor(X_all.shape[1])
        opt = torch.optim.Adam(net.parameters(), lr=1e-3)
        loss_fn = nn.L1Loss()

        X_tr_t = torch.tensor(X_tr, dtype=torch.float32)
        y_tr_t = torch.tensor(y_tr, dtype=torch.float32)
        X_val_t = torch.tensor(X_val, dtype=torch.float32)
        y_val_t = torch.tensor(y_val, dtype=torch.float32)

        best_val = float("inf")
        best_state = None
        patience_left = 12
        epochs_ran = 0

        for epoch in range(80):
            epochs_ran = epoch + 1
            net.train()
            for i in range(0, len(X_tr_t), 32):
                xb, yb = X_tr_t[i : i + 32], y_tr_t[i : i + 32]
                opt.zero_grad()
                loss = loss_fn(net(xb), yb)
                loss.backward()
                opt.step()

            net.eval()
            with torch.no_grad():
                val_loss = float(loss_fn(net(X_val_t), y_val_t).item())
            if val_loss < best_val:
                best_val = val_loss
                best_state = {k: v.clone() for k, v in net.state_dict().items()}
                patience_left = 12
            else:
                patience_left -= 1
                if patience_left <= 0:
                    break

        if best_state is not None:
            net.load_state_dict(best_state)
        net.eval()
        with torch.no_grad():
            raw_preds = net(torch.tensor(X_test_seq, dtype=torch.float32)).numpy().reshape(-1)
        meta = {
            "framework": f"torch-{torch.__version__}",
            "lookback": lookback,
            "epochs_ran": epochs_ran,
            "best_val_mae": round(best_val, 3),
        }
        return raw_preds, meta


def train_and_select(
    csv_path: Path = DEFAULT_CSV_PATH,
    artifact_path: Path = DEFAULT_ARTIFACT_PATH,
    eval_path: Path = DEFAULT_EVAL_PATH,
) -> dict[str, Any]:
    """Train default, tuned, and LSTM models, evaluate on test & Nov 2026, and export best model."""
    set_deterministic_seeds(SEED)

    df = pd.read_csv(csv_path)
    df["tanggal"] = pd.to_datetime(df["tanggal"])
    df = df.sort_values("tanggal").reset_index(drop=True)

    train_val = df[df["split_set"].isin(["train", "val"])].copy()
    test = df[df["split_set"] == "test"].copy()

    # Chronological sanity check
    assert train_val["tanggal"].max() < test["tanggal"].min(), "Data leakage in split!"

    X_train = train_val[SAFE_FEATURE_NAMES].to_numpy(dtype=float)
    y_train = train_val["pemakaian_ayam"].to_numpy(dtype=float)

    X_test = test[SAFE_FEATURE_NAMES].to_numpy(dtype=float)
    y_test = test["pemakaian_ayam"].to_numpy(dtype=float)
    hari_test = test["hari_ke"].to_numpy(dtype=int)

    nov_mask = (test["tanggal"] >= "2026-11-01") & (test["tanggal"] <= "2026-11-30")
    nov_mask_np = nov_mask.to_numpy()
    y_nov = y_test[nov_mask_np]
    hari_nov = hari_test[nov_mask_np]

    test_metrics: dict[str, dict[str, float]] = {}
    nov2026_metrics: dict[str, dict[str, float]] = {}
    test_preds_map: dict[str, np.ndarray] = {}

    # 1. Baselines from Data Science
    for b_col in ("baseline_dow_recent28", "fallback_7_hari_buka"):
        b_pred = postprocess_predictions(test[b_col].to_numpy(dtype=float), hari_test)
        test_preds_map[b_col] = b_pred
        test_metrics[b_col] = evaluate_model(y_test, b_pred, hari_test)
        nov2026_metrics[b_col] = evaluate_model(y_nov, b_pred[nov_mask_np], hari_nov)

    # 2. Hyperparameter tuning with TimeSeriesSplit (zero leakage)
    tscv = TimeSeriesSplit(n_splits=5)

    rf_search = RandomizedSearchCV(
        estimator=RandomForestRegressor(random_state=SEED, n_jobs=-1),
        param_distributions={
            "n_estimators": [200, 300, 500, 700],
            "max_depth": [6, 8, 10, 12, None],
            "min_samples_leaf": [1, 2, 3, 5, 8],
            "max_features": ["sqrt", 0.5, 0.7, 1.0],
        },
        n_iter=20,
        cv=tscv,
        scoring="neg_mean_absolute_error",
        random_state=SEED,
        n_jobs=-1,
    )
    rf_search.fit(X_train, y_train)

    hgb_search = RandomizedSearchCV(
        estimator=HistGradientBoostingRegressor(random_state=SEED),
        param_distributions={
            "max_iter": [150, 250, 350],
            "max_depth": [3, 4, 5, 7],
            "learning_rate": [0.02, 0.03, 0.05, 0.08],
            "min_samples_leaf": [10, 15, 20, 30],
            "l2_regularization": [0.0, 0.1, 1.0, 5.0],
        },
        n_iter=16,
        cv=tscv,
        scoring="neg_mean_absolute_error",
        random_state=SEED,
        n_jobs=-1,
    )
    hgb_search.fit(X_train, y_train)

    deployable_candidates = {
        "random_forest_default": RandomForestRegressor(
            n_estimators=300,
            max_depth=10,
            min_samples_leaf=3,
            random_state=SEED,
            n_jobs=-1,
        ),
        "random_forest_tuned": rf_search.best_estimator_,
        "hist_gradient_boosting_default": HistGradientBoostingRegressor(
            max_iter=200,
            max_depth=5,
            learning_rate=0.05,
            random_state=SEED,
        ),
        "hist_gradient_boosting_tuned": hgb_search.best_estimator_,
        "mlp_neural_net": Pipeline(
            [
                ("scaler", StandardScaler()),
                (
                    "mlp",
                    MLPRegressor(
                        hidden_layer_sizes=(64, 32),
                        max_iter=600,
                        random_state=SEED,
                        early_stopping=True,
                    ),
                ),
            ]
        ),
    }

    best_name = ""
    best_model = None
    best_mae = float("inf")

    for name, model in deployable_candidates.items():
        if name not in ("random_forest_tuned", "hist_gradient_boosting_tuned"):
            model.fit(X_train, y_train)
        raw_pred = model.predict(X_test)
        pred = postprocess_predictions(raw_pred, hari_test)
        test_preds_map[name] = pred
        test_metrics[name] = evaluate_model(y_test, pred, hari_test)
        nov2026_metrics[name] = evaluate_model(y_nov, pred[nov_mask_np], hari_nov)

        if test_metrics[name]["mae"] < best_mae:
            best_mae = test_metrics[name]["mae"]
            best_name = name
            best_model = model

    # 3. Deep Learning comparison: LSTM (Course 185 benchmark)
    X_all = df[SAFE_FEATURE_NAMES].to_numpy(dtype=float)
    y_all = df["pemakaian_ayam"].to_numpy(dtype=float)
    lstm_raw, lstm_meta = train_predict_lstm(X_all, y_all, n_train_val=len(train_val))
    lstm_pred = postprocess_predictions(lstm_raw, hari_test)
    test_preds_map["lstm_deep_learning"] = lstm_pred
    test_metrics["lstm_deep_learning"] = evaluate_model(y_test, lstm_pred, hari_test)
    nov2026_metrics["lstm_deep_learning"] = evaluate_model(y_nov, lstm_pred[nov_mask_np], hari_nov)

    best_params = {
        "random_forest_tuned": rf_search.best_params_,
        "hist_gradient_boosting_tuned": hgb_search.best_params_,
        "lstm_deep_learning": lstm_meta,
    }

    artifact_path.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "model": best_model,
        "model_name": best_name,
        "model_version": "1.1.0",
        "feature_names": SAFE_FEATURE_NAMES,
        "best_params": best_params,
        "test_metrics": test_metrics,
        "nov2026_metrics": nov2026_metrics,
    }
    joblib.dump(payload, artifact_path)

    daily_records = []
    for idx, row in enumerate(test.itertuples(index=False)):
        daily_records.append(
            {
                "tanggal": row.tanggal.strftime("%Y-%m-%d"),
                "hari_ke": int(row.hari_ke),
                "actual": round(float(y_test[idx]), 2),
                "baseline_dow_recent28": round(float(test_preds_map["baseline_dow_recent28"][idx]), 2),
                "fallback_7_hari_buka": round(float(test_preds_map["fallback_7_hari_buka"][idx]), 2),
                "random_forest_default": round(float(test_preds_map["random_forest_default"][idx]), 2),
                "random_forest_tuned": round(float(test_preds_map["random_forest_tuned"][idx]), 2),
                "best_model": round(float(test_preds_map[best_name][idx]), 2),
                "lstm_deep_learning": round(float(test_preds_map["lstm_deep_learning"][idx]), 2),
            }
        )

    eval_payload = {
        "dataset": {
            "csv_path": str(csv_path.relative_to(AI_SERVICE_ROOT.parent)).replace("\\", "/"),
            "total_rows": int(len(df)),
            "train_val_rows": int(len(train_val)),
            "test_rows": int(len(test)),
            "nov2026_rows": int(nov_mask_np.sum()),
            "n_features": len(SAFE_FEATURE_NAMES),
            "feature_names": SAFE_FEATURE_NAMES,
        },
        "selected_production_model": best_name,
        "model_version": "1.1.0",
        "best_params": best_params,
        "test_metrics": test_metrics,
        "nov2026_metrics": nov2026_metrics,
        "test_daily_predictions": daily_records,
    }
    eval_path.parent.mkdir(parents=True, exist_ok=True)
    eval_path.write_text(json.dumps(eval_payload, indent=2, ensure_ascii=False), encoding="utf-8")

    print("=== Evaluation on Test Split (2026-10-01 .. 2026-12-01, 62 hari) ===")
    for name, m in test_metrics.items():
        marker = " <-- SELECTED" if name == best_name else ""
        print(f"  {name:30s} | MAE: {m['mae']:7.3f} | RMSE: {m['rmse']:7.3f} | min={m['min_pred']:5.1f} | sun={m['sunday_max_pred']:4.1f}{marker}")

    print("\n=== Evaluation on Nov 2026 Actual SO (2026-11-01 .. 2026-11-30, 30 hari) ===")
    for name, m in nov2026_metrics.items():
        marker = " <-- SELECTED" if name == best_name else ""
        print(f"  {name:30s} | MAE: {m['mae']:7.3f} | RMSE: {m['rmse']:7.3f}{marker}")

    print(f"\nSaved artifact to: {artifact_path}")
    print(f"Saved evaluation JSON to: {eval_path}")
    return payload


if __name__ == "__main__":
    train_and_select()
