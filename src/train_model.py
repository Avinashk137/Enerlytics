"""Train and evaluate a Random Forest regression model."""
from __future__ import annotations

import json
from pathlib import Path

import joblib
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder

from src.config import DATA_PATH, MODEL_DIR, MODEL_INFO_PATH, MODEL_PATH
from src.preprocessing import add_calendar_features, load_and_clean_data

CATEGORICAL_FEATURES = ["ZoneID"]
NUMERIC_FEATURES = [
    "AvgTemperature",
    "Humidity",
    "SpecialEvent",
    "DayOfYear",
    "Month",
    "DayOfWeek",
    "IsWeekend",
]
ALL_FEATURES = CATEGORICAL_FEATURES + NUMERIC_FEATURES
TARGET = "EnergyConsumption (kWh)"


def build_model() -> Pipeline:
    """Build a preprocessing + Random Forest pipeline."""
    preprocessor = ColumnTransformer(
        transformers=[
            ("zone", OneHotEncoder(handle_unknown="ignore"), CATEGORICAL_FEATURES),
            ("numeric", "passthrough", NUMERIC_FEATURES),
        ]
    )
    regressor = RandomForestRegressor(
        n_estimators=300,
        min_samples_leaf=2,
        random_state=42,
        n_jobs=-1,
    )
    return Pipeline([("preprocessor", preprocessor), ("regressor", regressor)])


def train_and_evaluate(
    csv_path: str | Path = DATA_PATH,
    model_path: str | Path = MODEL_PATH,
    info_path: str | Path = MODEL_INFO_PATH,
) -> tuple[Pipeline, dict[str, float]]:
    """Use a chronological 80/20 split, evaluate, and save the fitted model.

    The model learns consumption for a day from that day's known/predicted
    weather, event flag, zone, and calendar features. For forecasting, the
    user supplies tomorrow's weather/event values, so the result is tomorrow's
    predicted consumption. No future consumption values are used as features.
    """
    df = add_calendar_features(load_and_clean_data(csv_path))
    unique_dates = sorted(df["Date"].dropna().unique())
    if len(unique_dates) < 10:
        raise ValueError("At least 10 unique dates are required for a time-based train/test split.")

    split_index = max(1, int(len(unique_dates) * 0.80))
    split_index = min(split_index, len(unique_dates) - 1)
    cutoff_date = unique_dates[split_index]
    train_df = df[df["Date"] < cutoff_date].copy()
    test_df = df[df["Date"] >= cutoff_date].copy()

    if train_df.empty or test_df.empty:
        raise ValueError("Unable to create non-empty chronological training and testing sets.")

    model = build_model()
    model.fit(train_df[ALL_FEATURES], train_df[TARGET])
    predictions = model.predict(test_df[ALL_FEATURES])

    metrics = {
        "mae_kwh": float(mean_absolute_error(test_df[TARGET], predictions)),
        "rmse_kwh": float(mean_squared_error(test_df[TARGET], predictions) ** 0.5),
        "r2": float(r2_score(test_df[TARGET], predictions)),
    }

    model_path = Path(model_path)
    info_path = Path(info_path)
    model_path.parent.mkdir(parents=True, exist_ok=True)
    info_path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(model, model_path)

    model_info = {
        "model_name": "RandomForestRegressor",
        "target": TARGET,
        "features": ALL_FEATURES,
        "categorical_features": CATEGORICAL_FEATURES,
        "numeric_features": NUMERIC_FEATURES,
        "known_zones": sorted(df["ZoneID"].unique().tolist()),
        "training_rows": int(len(train_df)),
        "testing_rows": int(len(test_df)),
        "train_end_date": str(train_df["Date"].max().date()),
        "test_start_date": str(test_df["Date"].min().date()),
        "metrics": metrics,
        "forecasting_note": "Input tomorrow's weather and event conditions to estimate tomorrow's consumption.",
    }
    info_path.write_text(json.dumps(model_info, indent=2), encoding="utf-8")

    print("Model training completed.")
    print(f"Training rows: {len(train_df):,} | Testing rows: {len(test_df):,}")
    print(f"Time split: train through {train_df['Date'].max().date()}, test from {test_df['Date'].min().date()}")
    print(f"MAE:  {metrics['mae_kwh']:.2f} kWh")
    print(f"RMSE: {metrics['rmse_kwh']:.2f} kWh")
    print(f"R²:   {metrics['r2']:.3f}")
    print(f"Saved model: {model_path}")
    return model, metrics


def main() -> None:
    train_and_evaluate()


if __name__ == "__main__":
    main()
