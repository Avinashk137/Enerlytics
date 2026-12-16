"""Create the required charts and save them under outputs/plots."""
from __future__ import annotations

from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

from src.analysis import correlation_table, event_day_comparison
from src.config import PLOT_DIR


def create_visualizations(df: pd.DataFrame, output_dir: str | Path = PLOT_DIR) -> list[Path]:
    """Create monthly trend, correlation heatmap, and event comparison plots."""
    output_dir = Path(output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)
    saved_paths: list[Path] = []

    # 1. Monthly energy usage trend, with a separate line for each zone.
    monthly = df.copy()
    monthly["Month"] = monthly["Date"].dt.to_period("M").dt.to_timestamp()
    monthly = monthly.groupby(["Month", "ZoneID"], as_index=False)["EnergyConsumption (kWh)"].mean()

    fig, ax = plt.subplots(figsize=(12, 6))
    for zone, zone_data in monthly.groupby("ZoneID"):
        ax.plot(zone_data["Month"], zone_data["EnergyConsumption (kWh)"], marker="o", linewidth=1.8, label=zone)
    ax.set_title("Monthly Average Daily Energy Consumption by Zone")
    ax.set_xlabel("Month")
    ax.set_ylabel("Average daily consumption (kWh)")
    ax.grid(True, alpha=0.3)
    ax.legend(title="Zone")
    fig.autofmt_xdate()
    fig.tight_layout()
    path = output_dir / "monthly_energy_trends.png"
    fig.savefig(path, dpi=160)
    plt.close(fig)
    saved_paths.append(path)

    # 2. Correlation heatmap for weather, event indicator, and consumption.
    corr = correlation_table(df)
    fig, ax = plt.subplots(figsize=(8, 6))
    image = ax.imshow(corr.to_numpy(), vmin=-1, vmax=1, aspect="auto", cmap="coolwarm")
    ax.set_xticks(np.arange(len(corr.columns)), labels=corr.columns, rotation=25, ha="right")
    ax.set_yticks(np.arange(len(corr.index)), labels=corr.index)
    for row in range(corr.shape[0]):
        for col in range(corr.shape[1]):
            ax.text(col, row, f"{corr.iloc[row, col]:.2f}", ha="center", va="center")
    ax.set_title("Correlation Heatmap")
    fig.colorbar(image, ax=ax, label="Correlation coefficient")
    fig.tight_layout()
    path = output_dir / "feature_correlation_heatmap.png"
    fig.savefig(path, dpi=160)
    plt.close(fig)
    saved_paths.append(path)

    # 3. Mean consumption on event days versus non-event days.
    event_summary = event_day_comparison(df)
    fig, ax = plt.subplots(figsize=(7, 5))
    ax.bar(event_summary["DayType"], event_summary["AverageConsumption_kWh"])
    ax.set_title("Average Energy Consumption: Event vs Non-event Days")
    ax.set_xlabel("Day type")
    ax.set_ylabel("Average daily consumption (kWh)")
    ax.grid(axis="y", alpha=0.3)
    fig.tight_layout()
    path = output_dir / "event_vs_non_event_consumption.png"
    fig.savefig(path, dpi=160)
    plt.close(fig)
    saved_paths.append(path)

    # 4. Helpful extra chart: average daily consumption by zone.
    zone_summary = df.groupby("ZoneID")["EnergyConsumption (kWh)"].mean().sort_values(ascending=False)
    fig, ax = plt.subplots(figsize=(8, 5))
    ax.bar(zone_summary.index, zone_summary.values)
    ax.set_title("Average Daily Energy Consumption by Zone")
    ax.set_xlabel("Zone ID")
    ax.set_ylabel("Average daily consumption (kWh)")
    ax.grid(axis="y", alpha=0.3)
    fig.tight_layout()
    path = output_dir / "average_consumption_by_zone.png"
    fig.savefig(path, dpi=160)
    plt.close(fig)
    saved_paths.append(path)

    return saved_paths
