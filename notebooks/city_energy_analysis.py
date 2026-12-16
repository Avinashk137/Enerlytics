"""Python export of city_energy_analysis.ipynb.
Run from the project root with: python notebooks/city_energy_analysis.py
"""

# %% [markdown]
# # City Energy Consumption Analysis & Prediction System
#
# **Bharat Intern – Data Science Internship Project**
#
# This notebook creates and analyzes a one-year synthetic electricity-consumption dataset for five city zones, visualizes patterns, and trains a Random Forest model to estimate next-day demand.
#
# > **Dataset note:** All readings are simulated with NumPy and Pandas. They are not measurements from a real city or electricity provider. Results should be presented as findings from a synthetic demonstration dataset.
#
# ### Project workflow
# 1. Generate/load the dataset (365 dates × 5 zones = 1,825 rows).
# 2. Inspect and clean the data.
# 3. Analyze monthly, zone-wise, weather, and event patterns.
# 4. Create the required visualizations.
# 5. Train/test a regression model using a chronological split.
# 6. Predict consumption using tomorrow's weather and event inputs.

# %%
# 1. Imports and project path setup
from pathlib import Path
import sys

import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
from IPython.display import display
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

PROJECT_ROOT = Path.cwd()
if not (PROJECT_ROOT / "src").exists():
    PROJECT_ROOT = PROJECT_ROOT.parent
sys.path.insert(0, str(PROJECT_ROOT))

from src.config import DATA_PATH, DEFAULT_YEAR, MODEL_DIR, MODEL_PATH, MODEL_INFO_PATH, PLOT_DIR
from src.generate_data import generate_synthetic_dataset
from src.preprocessing import load_and_clean_data, add_calendar_features
from src.analysis import (
    monthly_average_consumption,
    average_consumption_by_zone,
    event_day_comparison,
    correlation_table,
)
from src.train_model import build_model, ALL_FEATURES, TARGET

pd.set_option("display.max_columns", None)
pd.set_option("display.float_format", lambda value: f"{value:,.2f}")
print(f"Project folder: {PROJECT_ROOT}")

# %% [markdown]
# ## 2. Generate or load the synthetic dataset
#
# The generator uses a fixed random seed so the same dataset can be reproduced. It creates a full non-leap year and five distinct zones.

# %%
# Regenerate the CSV when needed. Comment this line out to preserve manual edits.
raw_df = generate_synthetic_dataset(year=DEFAULT_YEAR, seed=42, output_path=DATA_PATH)

print("Dataset shape:", raw_df.shape)
print("Number of dates:", pd.to_datetime(raw_df["Date"]).nunique())
print("Number of zones:", raw_df["ZoneID"].nunique())
display(raw_df.head(10))

# %% [markdown]
# ## 3. Initial data inspection and cleaning
#
# The cleaning function parses dates, checks required columns, removes duplicate date-zone rows, validates numeric ranges, and imputes invalid/missing numeric values with medians. Invalid event flags are replaced with the most frequent valid value.

# %%
print("Data types and non-null counts:")
raw_df.info()

print("\nMissing values before cleaning:")
display(raw_df.isna().sum().to_frame("MissingCount"))
print("Duplicate Date + ZoneID rows before cleaning:", raw_df.duplicated(["Date", "ZoneID"]).sum())

df = load_and_clean_data(DATA_PATH)
print("Cleaned dataset shape:", df.shape)
print("Duplicate Date + ZoneID rows after cleaning:", df.duplicated(["Date", "ZoneID"]).sum())
print("Missing values after cleaning:")
display(df.isna().sum().to_frame("MissingCount"))
display(df.describe(include="all"))

# %% [markdown]
# ## 4. Average consumption by month and by zone

# %%
monthly_summary = monthly_average_consumption(df)
zone_summary = average_consumption_by_zone(df)

print("Monthly mean daily consumption (first 20 rows):")
display(monthly_summary.head(20))
print("Average daily consumption by zone:")
display(zone_summary)

# %% [markdown]
# ## 5. Weather and special-event analysis

# %%
event_summary = event_day_comparison(df)
corr = correlation_table(df)

print("Average consumption on event and non-event days:")
display(event_summary)
print("Correlation matrix:")
display(corr.round(3))
print("Correlation describes association in this simulated dataset; it does not prove causation.")

# %% [markdown]
# ## 6. Required visualization 1 – Monthly energy usage trends
#
# Each line represents one zone. The plotted value is the average daily consumption for each month.

# %%
monthly_plot = df.copy()
monthly_plot["Month"] = monthly_plot["Date"].dt.to_period("M").dt.to_timestamp()
monthly_plot = monthly_plot.groupby(["Month", "ZoneID"], as_index=False)[TARGET].mean()

fig, ax = plt.subplots(figsize=(12, 6))
for zone, zone_data in monthly_plot.groupby("ZoneID"):
    ax.plot(zone_data["Month"], zone_data[TARGET], marker="o", label=zone)
ax.set_title("Monthly Average Daily Energy Consumption by Zone")
ax.set_xlabel("Month")
ax.set_ylabel("Average daily consumption (kWh)")
ax.grid(True, alpha=0.3)
ax.legend(title="Zone")
fig.autofmt_xdate()
plt.tight_layout()
plt.show()

# %% [markdown]
# ## 7. Required visualization 2 – Correlation heatmap

# %%
fig, ax = plt.subplots(figsize=(8, 6))
heatmap = ax.imshow(corr.to_numpy(), vmin=-1, vmax=1, aspect="auto", cmap="coolwarm")
ax.set_xticks(np.arange(len(corr.columns)), labels=corr.columns, rotation=25, ha="right")
ax.set_yticks(np.arange(len(corr.index)), labels=corr.index)
for row in range(corr.shape[0]):
    for col in range(corr.shape[1]):
        ax.text(col, row, f"{corr.iloc[row, col]:.2f}", ha="center", va="center")
ax.set_title("Correlation Heatmap")
fig.colorbar(heatmap, ax=ax, label="Correlation coefficient")
plt.tight_layout()
plt.show()

# %% [markdown]
# ## 8. Required visualization 3 – Event vs non-event consumption

# %%
fig, ax = plt.subplots(figsize=(7, 5))
ax.bar(event_summary["DayType"], event_summary["AverageConsumption_kWh"])
ax.set_title("Average Energy Consumption: Event vs Non-event Days")
ax.set_xlabel("Day type")
ax.set_ylabel("Average daily consumption (kWh)")
ax.grid(axis="y", alpha=0.3)
plt.tight_layout()
plt.show()

# %% [markdown]
# ## 9. Extra visualization – Zone-wise average consumption

# %%
fig, ax = plt.subplots(figsize=(8, 5))
ax.bar(zone_summary["ZoneID"], zone_summary["AverageDailyConsumption_kWh"])
ax.set_title("Average Daily Energy Consumption by Zone")
ax.set_xlabel("Zone ID")
ax.set_ylabel("Average daily consumption (kWh)")
ax.grid(axis="y", alpha=0.3)
plt.tight_layout()
plt.show()

# %% [markdown]
# ## 10. Prepare features and split chronologically
#
# The target is daily energy consumption. Inputs are the zone, that day's temperature, humidity, event flag, and calendar values. At prediction time, the user supplies **tomorrow's** weather and event information, so the model estimates tomorrow's target. The chronological split trains on earlier dates and tests on later dates.

# %%
model_df = add_calendar_features(df)
unique_dates = sorted(model_df["Date"].unique())
split_index = max(1, int(len(unique_dates) * 0.80))
split_index = min(split_index, len(unique_dates) - 1)
cutoff_date = unique_dates[split_index]

train_df = model_df[model_df["Date"] < cutoff_date].copy()
test_df = model_df[model_df["Date"] >= cutoff_date].copy()
X_train, y_train = train_df[ALL_FEATURES], train_df[TARGET]
X_test, y_test = test_df[ALL_FEATURES], test_df[TARGET]

print(f"Training date range: {train_df['Date'].min().date()} to {train_df['Date'].max().date()}")
print(f"Testing date range:  {test_df['Date'].min().date()} to {test_df['Date'].max().date()}")
print(f"Training rows: {len(train_df):,} | Testing rows: {len(test_df):,}")

# %% [markdown]
# ## 11. Train Random Forest and evaluate with MAE

# %%
model = build_model()
model.fit(X_train, y_train)
y_pred = model.predict(X_test)

mae = mean_absolute_error(y_test, y_pred)
rmse = mean_squared_error(y_test, y_pred) ** 0.5
r2 = r2_score(y_test, y_pred)

metrics = pd.DataFrame({
    "Metric": ["MAE (kWh)", "RMSE (kWh)", "R-squared"],
    "Value": [mae, rmse, r2],
})
display(metrics)
print(f"On average, the model's absolute prediction error is about {mae:.2f} kWh on this synthetic test set.")

# %% [markdown]
# ## 12. Actual vs predicted values

# %%
fig, ax = plt.subplots(figsize=(7, 6))
ax.scatter(y_test, y_pred, alpha=0.55)
minimum = min(float(y_test.min()), float(y_pred.min()))
maximum = max(float(y_test.max()), float(y_pred.max()))
ax.plot([minimum, maximum], [minimum, maximum], linestyle="--")
ax.set_title("Actual vs Predicted Energy Consumption")
ax.set_xlabel("Actual consumption (kWh)")
ax.set_ylabel("Predicted consumption (kWh)")
ax.grid(True, alpha=0.3)
plt.tight_layout()
plt.show()

# %% [markdown]
# ## 13. Example next-day prediction
#
# Edit the example inputs to test a different zone, temperature, humidity, or event value. The forecast date below is the day after the final date in the supplied synthetic dataset. For the interactive console version, run `python -m src.predict` from the project root.

# %%
from src.predict import predict_next_day

example_zone = "ZONE_02"
tomorrow_temperature = 32.0
tomorrow_humidity = 65.0
tomorrow_event = 0
forecast_date = (df["Date"].max() + pd.Timedelta(days=1)).date()

example_prediction = predict_next_day(
    zone_id=example_zone,
    temperature=tomorrow_temperature,
    humidity=tomorrow_humidity,
    special_event=tomorrow_event,
    forecast_date=forecast_date,
)
print(f"Forecast date: {forecast_date}")
print(f"Predicted consumption for {example_zone}: {example_prediction:,.2f} kWh")

# %% [markdown]
# ## 14. Save the trained model and project charts
#
# The supporting Python scripts can reproduce the workflow from the terminal. This cell saves the fitted model pipeline so it can be reused by `src/predict.py`.

# %%
import json
import joblib
from src.visualization import create_visualizations

MODEL_DIR.mkdir(parents=True, exist_ok=True)
joblib.dump(model, MODEL_PATH)
model_info = {
    "model_name": "RandomForestRegressor",
    "target": TARGET,
    "features": ALL_FEATURES,
    "known_zones": sorted(df["ZoneID"].unique().tolist()),
    "training_rows": int(len(train_df)),
    "testing_rows": int(len(test_df)),
    "train_end_date": str(train_df["Date"].max().date()),
    "test_start_date": str(test_df["Date"].min().date()),
    "metrics": {"mae_kwh": float(mae), "rmse_kwh": float(rmse), "r2": float(r2)},
}
MODEL_INFO_PATH.write_text(json.dumps(model_info, indent=2), encoding="utf-8")
saved_plots = create_visualizations(df, PLOT_DIR)

print(f"Saved model: {MODEL_PATH}")
print(f"Saved model metadata: {MODEL_INFO_PATH}")
print("Saved plots:")
for plot_path in saved_plots:
    print(" -", plot_path)

# %% [markdown]
# ## 15. Findings and conclusion
#
# Use the tables and metrics above when writing your internship report. Summarize the observed highest-usage zone, monthly changes, weather/event associations, and test-set MAE. Be clear that these are patterns from a generated dataset, not verified facts about a real city.
#
# ### Suggested conclusion format
#
# - **Zone comparison:** State which zone has the largest average daily demand and compare it with the lowest-demand zone.
# - **Seasonality:** Describe how the monthly trend changes across the year.
# - **Weather and events:** Report the correlation coefficients and event/non-event averages without claiming causation.
# - **Model evaluation:** Explain MAE in kWh and state that the model was evaluated on later dates than those used for training.
# - **Limitations:** Mention synthetic data, one year of history, and the assumption that tomorrow's weather/event information is available.
