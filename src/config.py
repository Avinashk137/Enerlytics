"""Shared project paths and dataset configuration."""
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = PROJECT_ROOT / "data"
OUTPUT_DIR = PROJECT_ROOT / "outputs"
PLOT_DIR = OUTPUT_DIR / "plots"
MODEL_DIR = PROJECT_ROOT / "models"

DATA_PATH = DATA_DIR / "city_energy_consumption.csv"
MODEL_PATH = MODEL_DIR / "energy_consumption_model.joblib"
MODEL_INFO_PATH = MODEL_DIR / "model_info.json"

DEFAULT_YEAR = 2025  # A complete, non-leap synthetic calendar year (365 days).
DEFAULT_ZONES = ["ZONE_01", "ZONE_02", "ZONE_03", "ZONE_04", "ZONE_05"]
RANDOM_SEED = 42

EXPECTED_COLUMNS = [
    "Date",
    "ZoneID",
    "AvgTemperature",
    "Humidity",
    "SpecialEvent",
    "EnergyConsumption (kWh)",
]
