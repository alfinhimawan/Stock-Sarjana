"""Forecasting inference service with missing-day imputation & recursive multi-step prediction."""

from __future__ import annotations

from datetime import date, timedelta
from pathlib import Path
import joblib
import numpy as np

from app.schemas import HistoryItem, PredictionPoint
from app.services.calendar_features import SAFE_FEATURE_NAMES, build_calendar_features


class ChickenForecaster:
    """Loads trained forecasting artifact and serves predictions."""

    def __init__(self, artifact_path: str | Path) -> None:
        self.artifact_path = Path(artifact_path)
        self.model = None
        self.model_name: str = "unloaded"
        self.model_version: str = "0.0.0"
        self.feature_names: list[str] = SAFE_FEATURE_NAMES
        self._load()

    def _load(self) -> None:
        if not self.artifact_path.exists():
            return
        payload = joblib.load(self.artifact_path)
        self.model = payload["model"]
        self.model_name = payload.get("model_name", "unknown")
        self.model_version = payload.get("model_version", "1.0.0")
        self.feature_names = payload.get("feature_names", SAFE_FEATURE_NAMES)

    @property
    def is_loaded(self) -> bool:
        return self.model is not None

    @staticmethod
    def _impute_history(history_30d: list[HistoryItem]) -> tuple[dict[date, float], float]:
        """Impute missing non-Sunday entries using same-weekday mean (or open-day mean)."""
        sorted_items = sorted(history_30d, key=lambda x: x.date)
        by_dow: dict[int, list[float]] = {i: [] for i in range(7)}
        open_values: list[float] = []

        for item in sorted_items:
            if item.date.weekday() == 6:
                continue
            if not item.is_missing and item.pemakaian_ayam is not None:
                val = float(item.pemakaian_ayam)
                by_dow[item.date.weekday()].append(val)
                open_values.append(val)

        global_open_mean = float(np.mean(open_values)) if open_values else 200.0
        dow_means = {
            dow: (float(np.mean(vals)) if vals else global_open_mean)
            for dow, vals in by_dow.items()
        }

        series: dict[date, float] = {}
        start_date = sorted_items[0].date
        end_date = sorted_items[-1].date
        raw_map = {item.date: item for item in sorted_items}

        cursor = start_date
        while cursor <= end_date:
            if cursor.weekday() == 6:
                series[cursor] = 0.0
            else:
                item = raw_map.get(cursor)
                if item is not None and not item.is_missing and item.pemakaian_ayam is not None:
                    series[cursor] = float(item.pemakaian_ayam)
                else:
                    series[cursor] = dow_means[cursor.weekday()]
            cursor += timedelta(days=1)

        return series, global_open_mean

    @staticmethod
    def _build_lag_rolling(
        target_date: date,
        series: dict[date, float],
        fallback_mean: float,
    ) -> dict[str, float]:
        """Compute lag_* and rolling_* features strictly from dates < target_date."""

        def get_lag(k: int) -> float:
            d = target_date - timedelta(days=k)
            if d.weekday() == 6:
                return series.get(d, 0.0)
            return series.get(d, fallback_mean)

        def get_window(window: int) -> list[float]:
            vals = []
            for i in range(1, window + 1):
                d = target_date - timedelta(days=i)
                if d in series:
                    vals.append(series[d])
            return vals if vals else [fallback_mean]

        w7 = get_window(7)
        w14 = get_window(14)
        w30 = get_window(30)

        return {
            "lag_1": get_lag(1),
            "lag_2": get_lag(2),
            "lag_3": get_lag(3),
            "lag_7": get_lag(7),
            "lag_14": get_lag(14),
            "lag_28": get_lag(28),
            "rolling_mean_7": float(np.mean(w7)),
            "rolling_std_7": float(np.std(w7, ddof=1)) if len(w7) > 1 else 0.0,
            "rolling_mean_14": float(np.mean(w14)),
            "rolling_mean_30": float(np.mean(w30)),
        }

    def _predict_single_day(
        self,
        target_date: date,
        series: dict[date, float],
        fallback_mean: float,
    ) -> float:
        """Predict usage for target_date, enforcing Sunday=0 and non-negative output."""
        if target_date.weekday() == 6:
            return 0.0

        feats = build_calendar_features(target_date)
        feats.update(self._build_lag_rolling(target_date, series, fallback_mean))
        X = np.array([[feats[name] for name in self.feature_names]], dtype=float)
        raw = float(self.model.predict(X)[0])
        return round(max(0.0, raw), 1)

    def predict(
        self,
        as_of_date: date,
        horizon_days: int,
        history_30d: list[HistoryItem],
    ) -> tuple[str, str, list[PredictionPoint]]:
        """Run recursive multi-step forecast from as_of_date + 1 through as_of_date + horizon_days."""
        if not self.is_loaded:
            raise RuntimeError("Forecasting model artifact is not loaded")

        series, fallback_mean = self._impute_history(history_30d)
        last_hist_date = max(series.keys())

        # Bridge any gap between last history date and as_of_date (inclusive)
        cursor = last_hist_date + timedelta(days=1)
        while cursor <= as_of_date:
            if cursor not in series:
                series[cursor] = self._predict_single_day(cursor, series, fallback_mean)
            cursor += timedelta(days=1)

        predictions: list[PredictionPoint] = []
        for step in range(1, horizon_days + 1):
            target_date = as_of_date + timedelta(days=step)
            pred_val = self._predict_single_day(target_date, series, fallback_mean)
            series[target_date] = pred_val
            predictions.append(PredictionPoint(date=target_date, predicted_usage=pred_val))

        return self.model_name, self.model_version, predictions
