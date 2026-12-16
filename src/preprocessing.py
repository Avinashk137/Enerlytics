"""Load, validate, clean, and feature-engineer energy data."""
from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd

from src.config import DATA_PATH, EXPECTED_COLUMNS


class DataValidationError(ValueError):
    """Raised when a dataset cannot be safely cleaned or modeled."""


def load_and_clean_data(csv_path: str | Path = DATA_PATH) -> pd.DataFrame:
    """Load CSV data and apply basic, documented data-quality rules.

    Rules:
    - Required columns must exist.
    - Invalid dates and empty zone IDs are dropped.
    - Duplicate Date + ZoneID records are reduced to the first record.
    - Invalid numeric values are converted to missing values and median-imputed.
    - Humidity must be in [0, 100], temperature in [-20, 60], and consumption > 0.
    - SpecialEvent is restricted to 0/1; missing/invalid flags use the mode.
    """
    csv_path = Path(csv_path)
    if not csv_path.exists():
        raise FileNotFoundError(
            f"Dataset not found at {csv_path}. Run `python -m src.generate_data` first."
        )

    df = pd.read_csv(csv_path)
    missing_columns = [column for column in EXPECTED_COLUMNS if column not in df.columns]
    if missing_columns:
        raise DataValidationError(f"Missing required columns: {missing_columns}")

    df = df[EXPECTED_COLUMNS].copy()
    df["Date"] = pd.to_datetime(df["Date"], errors="coerce")
    df["ZoneID"] = df["ZoneID"].astype("string").str.strip()
    df = df.dropna(subset=["Date", "ZoneID"])
    df = df[df["ZoneID"] != ""].copy()

    numeric_columns = [
        "AvgTemperature",
        "Humidity",
        "SpecialEvent",
        "EnergyConsumption (kWh)",
    ]
    for column in numeric_columns:
        df[column] = pd.to_numeric(df[column], errors="coerce")

    df.loc[~df["AvgTemperature"].between(-20, 60), "AvgTemperature"] = np.nan
    df.loc[~df["Humidity"].between(0, 100), "Humidity"] = np.nan
    df.loc[~df["EnergyConsumption (kWh)"].gt(0), "EnergyConsumption (kWh)"] = np.nan
    df.loc[~df["SpecialEvent"].isin([0, 1]), "SpecialEvent"] = np.nan

    # Resolve duplicate daily observations before imputing values.
    df = df.drop_duplicates(subset=["Date", "ZoneID"], keep="first").copy()

    for column in ["AvgTemperature", "Humidity", "EnergyConsumption (kWh)"]:
        median_value = df[column].median()
        if pd.isna(median_value):
            raise DataValidationError(f"Column {column!r} has no valid values to impute from.")
        df[column] = df[column].fillna(median_value)

    event_mode = df["SpecialEvent"].mode(dropna=True)
    event_fill = int(event_mode.iloc[0]) if not event_mode.empty else 0
    df["SpecialEvent"] = df["SpecialEvent"].fillna(event_fill).astype(int)

    df["ZoneID"] = df["ZoneID"].astype(str)
    df["Date"] = pd.to_datetime(df["Date"])
    df = df.sort_values(["Date", "ZoneID"]).reset_index(drop=True)
    return df


def add_calendar_features(df: pd.DataFrame) -> pd.DataFrame:
    """Add calendar features used by the prediction model."""
    result = df.copy()
    result["DayOfYear"] = result["Date"].dt.dayofyear
    result["Month"] = result["Date"].dt.month
    result["DayOfWeek"] = result["Date"].dt.dayofweek
    result["IsWeekend"] = (result["DayOfWeek"] >= 5).astype(int)
    return result
