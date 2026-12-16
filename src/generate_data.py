"""Generate a realistic-looking synthetic city electricity dataset.

The generated values are simulated for learning purposes; they are not
measurements from a real city or utility provider.
"""
from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np
import pandas as pd

from src.config import DATA_PATH, DEFAULT_YEAR, DEFAULT_ZONES, RANDOM_SEED


def generate_synthetic_dataset(
    year: int = DEFAULT_YEAR,
    zones: list[str] | None = None,
    seed: int = RANDOM_SEED,
    output_path: str | Path = DATA_PATH,
) -> pd.DataFrame:
    """Create 365 daily records per zone and save them as a CSV file."""
    zones = zones or DEFAULT_ZONES
    rng = np.random.default_rng(seed)
    dates = pd.date_range(f"{year}-01-01", f"{year}-12-31", freq="D")

    # Different zone baselines represent different mixes of homes and businesses.
    base_demand = {
        "ZONE_01": 1150.0,
        "ZONE_02": 1530.0,
        "ZONE_03": 2075.0,
        "ZONE_04": 1760.0,
        "ZONE_05": 970.0,
    }
    event_uplift = {
        "ZONE_01": 110.0,
        "ZONE_02": 300.0,
        "ZONE_03": 180.0,
        "ZONE_04": 255.0,
        "ZONE_05": 95.0,
    }
    weekend_effect = {
        "ZONE_01": 35.0,
        "ZONE_02": -125.0,
        "ZONE_03": -30.0,
        "ZONE_04": -90.0,
        "ZONE_05": 55.0,
    }

    # One city-wide event flag per date, with a few additional local events.
    city_event = rng.binomial(1, 0.055, size=len(dates))
    rows: list[dict] = []

    for zone_index, zone in enumerate(zones):
        baseline = base_demand.get(zone, 1200.0 + 180.0 * zone_index)
        zone_event_uplift = event_uplift.get(zone, 160.0)
        zone_weekend_effect = weekend_effect.get(zone, 0.0)
        zone_temperature_offset = (zone_index - (len(zones) - 1) / 2) * 0.25

        for index, current_date in enumerate(dates):
            day_of_year = current_date.dayofyear
            # Warmest period is around late spring / early summer.
            seasonal_temperature = 27.0 + 6.3 * np.sin(
                2 * np.pi * (day_of_year - 80) / 365.0
            )
            temperature = seasonal_temperature + zone_temperature_offset + rng.normal(0, 1.8)
            humidity = 66.0 - 0.72 * (temperature - 27.0) + rng.normal(0, 7.5)
            humidity = float(np.clip(humidity, 28.0, 96.0))

            local_event = int(rng.random() < 0.012)
            special_event = int(bool(city_event[index] or local_event))
            is_weekend = current_date.dayofweek >= 5

            # Cooling demand rises above 24°C; cold-weather demand rises below 18°C.
            cooling_load = 27.0 * max(temperature - 24.0, 0.0)
            heating_load = 8.0 * max(18.0 - temperature, 0.0)
            humidity_load = 1.15 * (humidity - 60.0)
            event_load = zone_event_uplift * special_event
            weekend_load = zone_weekend_effect if is_weekend else 0.0
            gentle_trend = 0.10 * index
            random_noise = rng.normal(0, 42.0)

            consumption = (
                baseline
                + cooling_load
                + heating_load
                + humidity_load
                + event_load
                + weekend_load
                + gentle_trend
                + random_noise
            )
            consumption = max(150.0, float(consumption))

            rows.append(
                {
                    "Date": current_date,
                    "ZoneID": zone,
                    "AvgTemperature": round(float(temperature), 2),
                    "Humidity": round(humidity, 2),
                    "SpecialEvent": special_event,
                    "EnergyConsumption (kWh)": round(consumption, 2),
                }
            )

    df = pd.DataFrame(rows)
    df = df[["Date", "ZoneID", "AvgTemperature", "Humidity", "SpecialEvent", "EnergyConsumption (kWh)"]]
    df["Date"] = pd.to_datetime(df["Date"]).dt.strftime("%Y-%m-%d")

    output_path = Path(output_path)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(output_path, index=False)
    print(f"Dataset saved: {output_path}")
    print(f"Rows: {len(df):,} | Zones: {df['ZoneID'].nunique()} | Dates: {df['Date'].nunique()}")
    return df


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate synthetic city energy data.")
    parser.add_argument("--year", type=int, default=DEFAULT_YEAR, help="Calendar year to simulate (default: 2025).")
    parser.add_argument("--seed", type=int, default=RANDOM_SEED, help="Random seed for reproducible data.")
    parser.add_argument("--output", type=Path, default=DATA_PATH, help="Output CSV path.")
    args = parser.parse_args()
    generate_synthetic_dataset(year=args.year, seed=args.seed, output_path=args.output)


if __name__ == "__main__":
    main()
