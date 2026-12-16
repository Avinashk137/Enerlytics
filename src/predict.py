"""Interactive console interface for next-day energy prediction."""
from __future__ import annotations

import json
from datetime import date, timedelta
from pathlib import Path

import joblib
import pandas as pd

from src.config import MODEL_INFO_PATH, MODEL_PATH
from src.train_model import ALL_FEATURES


def predict_next_day(
    zone_id: str,
    temperature: float,
    humidity: float,
    special_event: int,
    forecast_date: date | None = None,
    model_path: str | Path = MODEL_PATH,
    info_path: str | Path = MODEL_INFO_PATH,
) -> float:
    """Predict one zone's energy consumption for the supplied forecast date."""
    model_path = Path(model_path)
    info_path = Path(info_path)
    if not model_path.exists() or not info_path.exists():
        raise FileNotFoundError("Trained model files are missing. Run `python -m src.train_model` first.")

    model_info = json.loads(info_path.read_text(encoding="utf-8"))
    known_zones = model_info.get("known_zones", [])
    zone_id = str(zone_id).strip().upper()
    if zone_id not in known_zones:
        raise ValueError(f"Unknown ZoneID {zone_id!r}. Choose one of: {', '.join(known_zones)}")
    if not -20 <= float(temperature) <= 60:
        raise ValueError("Temperature must be between -20°C and 60°C.")
    if not 0 <= float(humidity) <= 100:
        raise ValueError("Humidity must be between 0% and 100%.")
    if special_event not in (0, 1):
        raise ValueError("SpecialEvent must be 0 (No) or 1 (Yes).")

    forecast_date = forecast_date or (date.today() + timedelta(days=1))
    row = pd.DataFrame(
        [
            {
                "ZoneID": zone_id,
                "AvgTemperature": float(temperature),
                "Humidity": float(humidity),
                "SpecialEvent": int(special_event),
                "DayOfYear": forecast_date.timetuple().tm_yday,
                "Month": forecast_date.month,
                "DayOfWeek": forecast_date.weekday(),
                "IsWeekend": int(forecast_date.weekday() >= 5),
            }
        ],
        columns=ALL_FEATURES,
    )
    model = joblib.load(model_path)
    prediction = float(model.predict(row)[0])
    return max(0.0, prediction)


def _read_float(prompt: str, lower: float, upper: float) -> float:
    while True:
        raw_value = input(prompt).strip()
        try:
            value = float(raw_value)
        except ValueError:
            print("Please enter a valid number.")
            continue
        if not lower <= value <= upper:
            print(f"Value must be between {lower} and {upper}.")
            continue
        return value


def run_console() -> None:
    """Prompt for inputs, validate them, and print the prediction."""
    if not MODEL_INFO_PATH.exists():
        print("Model not found. First run: python -m src.train_model")
        return

    info = json.loads(MODEL_INFO_PATH.read_text(encoding="utf-8"))
    zones = info.get("known_zones", [])
    print("\nCITY ENERGY CONSUMPTION - NEXT-DAY PREDICTION")
    print(f"Available zones: {', '.join(zones)}")

    while True:
        zone_id = input("Enter Zone ID: ").strip().upper()
        if zone_id in zones:
            break
        print(f"Invalid zone. Choose one of: {', '.join(zones)}")

    temperature = _read_float("Tomorrow's average temperature (°C): ", -20, 60)
    humidity = _read_float("Tomorrow's humidity (%): ", 0, 100)
    while True:
        try:
            event = int(input("Special event tomorrow? (0 = No, 1 = Yes): ").strip())
        except ValueError:
            print("Enter 0 or 1.")
            continue
        if event in (0, 1):
            break
        print("Enter 0 for No or 1 for Yes.")

    try:
        tomorrow = date.today() + timedelta(days=1)
        prediction = predict_next_day(zone_id, temperature, humidity, event, tomorrow)
        print(f"\nForecast date: {tomorrow.isoformat()}")
        print(f"Predicted energy consumption for {zone_id}: {prediction:,.2f} kWh")
        print("Note: This is an estimate from a synthetic training dataset.")
    except (ValueError, FileNotFoundError) as exc:
        print(f"Prediction could not be completed: {exc}")


if __name__ == "__main__":
    run_console()
