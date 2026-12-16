"""Tabular analysis helpers for the synthetic energy dataset."""
from __future__ import annotations

import pandas as pd


def monthly_average_consumption(df: pd.DataFrame) -> pd.DataFrame:
    """Return average daily consumption by month and zone."""
    work = df.copy()
    work["Month"] = work["Date"].dt.to_period("M").astype(str)
    return (
        work.groupby(["Month", "ZoneID"], as_index=False)["EnergyConsumption (kWh)"]
        .mean()
        .rename(columns={"EnergyConsumption (kWh)": "AverageConsumption_kWh"})
    )


def average_consumption_by_zone(df: pd.DataFrame) -> pd.DataFrame:
    """Return average daily consumption for each zone."""
    return (
        df.groupby("ZoneID", as_index=False)["EnergyConsumption (kWh)"]
        .mean()
        .rename(columns={"EnergyConsumption (kWh)": "AverageDailyConsumption_kWh"})
        .sort_values("AverageDailyConsumption_kWh", ascending=False)
    )


def event_day_comparison(df: pd.DataFrame) -> pd.DataFrame:
    """Compare mean consumption on event and non-event days."""
    averages = (
        df.groupby("SpecialEvent")["EnergyConsumption (kWh)"]
        .mean()
        .reindex([0, 1])
        .rename(index={0: "Non-event day", 1: "Event day"})
    )
    return averages.rename_axis("DayType").reset_index(name="AverageConsumption_kWh")


def correlation_table(df: pd.DataFrame) -> pd.DataFrame:
    """Compute correlations among numeric weather/event/consumption fields."""
    columns = [
        "AvgTemperature",
        "Humidity",
        "SpecialEvent",
        "EnergyConsumption (kWh)",
    ]
    return df[columns].corr(numeric_only=True)


def print_analysis_summary(df: pd.DataFrame) -> None:
    """Print compact summaries to the console."""
    print("\nAVERAGE DAILY CONSUMPTION BY ZONE")
    print(average_consumption_by_zone(df).to_string(index=False, formatters={"AverageDailyConsumption_kWh": "{:,.2f}".format}))

    print("\nAVERAGE CONSUMPTION BY MONTH AND ZONE (first 15 rows)")
    print(monthly_average_consumption(df).head(15).to_string(index=False, formatters={"AverageConsumption_kWh": "{:,.2f}".format}))

    print("\nEVENT VS NON-EVENT DAYS")
    print(event_day_comparison(df).to_string(index=False, formatters={"AverageConsumption_kWh": "{:,.2f}".format}))

    print("\nCORRELATION MATRIX")
    print(correlation_table(df).round(3).to_string())
