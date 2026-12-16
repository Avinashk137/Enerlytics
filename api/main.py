"""FastAPI backend for ENERLYTICS - Intelligent Electricity Analytics."""
from __future__ import annotations

import json
import os
from contextlib import asynccontextmanager
from datetime import date, timedelta
from typing import Literal

import joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel, Field, field_validator

from src.analysis import (
    average_consumption_by_zone,
    correlation_table,
    event_day_comparison,
    monthly_average_consumption,
)
from src.config import DATA_PATH, MODEL_INFO_PATH, MODEL_PATH
from src.preprocessing import add_calendar_features, load_and_clean_data
from src.train_model import ALL_FEATURES, TARGET

SYNTHETIC_DISCLAIMER = "Synthetic Demonstration Dataset – Not Verified Real-World Electricity Data"
MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


class AppState:
    """In-memory cache for dataset, trained model, and precomputed test-set evaluation."""

    df: pd.DataFrame
    feature_df: pd.DataFrame
    model: object
    model_info: dict
    test_eval_df: pd.DataFrame


state = AppState()


def load_artifacts() -> None:
    """Load cleaned dataset, saved Random Forest model, and metadata once at startup."""
    df = load_and_clean_data(DATA_PATH)
    feature_df = add_calendar_features(df)

    if not MODEL_PATH.exists() or not MODEL_INFO_PATH.exists():
        raise RuntimeError(
            "Trained model artifacts are missing. Run `python -m src.train_model` first."
        )

    model = joblib.load(MODEL_PATH)
    model_info = json.loads(MODEL_INFO_PATH.read_text(encoding="utf-8"))

    test_start = pd.to_datetime(model_info.get("test_start_date", "2025-10-20"))
    test_df = feature_df[feature_df["Date"] >= test_start].copy()
    if not test_df.empty:
        test_df["PredictedConsumption_kWh"] = np.maximum(
            0.0, model.predict(test_df[ALL_FEATURES])
        )
        test_df["Residual_kWh"] = test_df[TARGET] - test_df["PredictedConsumption_kWh"]
    else:
        test_df["PredictedConsumption_kWh"] = pd.Series(dtype=float)
        test_df["Residual_kWh"] = pd.Series(dtype=float)

    state.df = df
    state.feature_df = feature_df
    state.model = model
    state.model_info = model_info
    state.test_eval_df = test_df


@asynccontextmanager
async def lifespan(_: FastAPI):
    load_artifacts()
    yield


app = FastAPI(
    title="ENERLYTICS API",
    description="Intelligent Electricity Analytics & Demand Prediction API",
    version="1.0.0",
    lifespan=lifespan,
)

cors_origins_env = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
allowed_origins = [origin.strip() for origin in cors_origins_env.split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root() -> dict:
    return {
        "service": "ENERLYTICS API",
        "status": "running",
        "docs": "/docs",
        "health": "/api/health",
        "disclaimer": SYNTHETIC_DISCLAIMER,
    }


def _filter_dataframe(
    df: pd.DataFrame,
    zone_id: str | None = None,
    start_date: date | None = None,
    end_date: date | None = None,
    special_event: int | None = None,
    search: str | None = None,
) -> pd.DataFrame:
    """Apply common query filters cleanly without mutating the cached DataFrame."""
    filtered = df
    if zone_id and zone_id.upper() != "ALL":
        zones = [z.strip().upper() for z in zone_id.split(",") if z.strip()]
        filtered = filtered[filtered["ZoneID"].isin(zones)]
    if start_date is not None:
        filtered = filtered[filtered["Date"] >= pd.Timestamp(start_date)]
    if end_date is not None:
        filtered = filtered[filtered["Date"] <= pd.Timestamp(end_date)]
    if special_event in (0, 1):
        filtered = filtered[filtered["SpecialEvent"] == special_event]
    if search and search.strip():
        term = search.strip().lower()
        date_str = filtered["Date"].dt.strftime("%Y-%m-%d").str.lower()
        zone_str = filtered["ZoneID"].str.lower()
        event_str = np.where(filtered["SpecialEvent"] == 1, "event", "normal")
        mask = (
            date_str.str.contains(term, regex=False)
            | zone_str.str.contains(term, regex=False)
            | pd.Series(event_str, index=filtered.index).str.contains(term, regex=False)
            | filtered["AvgTemperature"].astype(str).str.contains(term, regex=False)
            | filtered["Humidity"].astype(str).str.contains(term, regex=False)
            | filtered[TARGET].astype(str).str.contains(term, regex=False)
        )
        filtered = filtered[mask]
    return filtered.copy()


class PredictionRequest(BaseModel):
    zone_id: str = Field(..., description="City zone identifier, e.g. ZONE_01")
    temperature: float = Field(..., ge=-20.0, le=60.0, description="Average temperature in °C")
    humidity: float = Field(..., ge=0.0, le=100.0, description="Relative humidity in %")
    special_event: int = Field(..., ge=0, le=1, description="0 for normal day, 1 for special event")
    forecast_date: date | None = Field(default=None, description="Target date for prediction")

    @field_validator("zone_id")
    @classmethod
    def normalize_zone(cls, value: str) -> str:
        cleaned = value.strip().upper()
        if not cleaned:
            raise ValueError("ZoneID cannot be empty.")
        return cleaned


@app.get("/api/health")
def health_check() -> dict:
    return {
        "status": "ok",
        "records_loaded": int(len(state.df)),
        "model_name": state.model_info.get("model_name"),
        "disclaimer": SYNTHETIC_DISCLAIMER,
    }


@app.get("/api/summary")
def get_summary() -> dict:
    """Return city-wide KPI metrics, zone leader, model metrics, and recent daily records."""
    df = state.df
    if df.empty:
        raise HTTPException(status_code=500, detail="Dataset is empty.")

    zone_stats = average_consumption_by_zone(df)
    zone_totals = df.groupby("ZoneID", as_index=False)[TARGET].sum()
    zone_merged = zone_stats.merge(zone_totals, on="ZoneID")
    top_zone = zone_merged.iloc[0]
    low_zone = zone_merged.iloc[-1]

    daily_city = (
        df.groupby("Date", as_index=False)
        .agg(
            total_kwh=(TARGET, "sum"),
            avg_zone_kwh=(TARGET, "mean"),
            avg_temp=("AvgTemperature", "mean"),
            avg_humidity=("Humidity", "mean"),
            event_zones=("SpecialEvent", "sum"),
        )
        .sort_values("Date")
    )

    latest_date = df["Date"].max()
    recent_records = (
        df.sort_values(["Date", "ZoneID"], ascending=[False, True])
        .head(15)
        .copy()
    )
    recent_records_list = [
        {
            "date": row["Date"].strftime("%Y-%m-%d"),
            "zone_id": row["ZoneID"],
            "avg_temperature": round(float(row["AvgTemperature"]), 2),
            "humidity": round(float(row["Humidity"]), 2),
            "special_event": int(row["SpecialEvent"]),
            "energy_consumption_kwh": round(float(row[TARGET]), 2),
        }
        for _, row in recent_records.iterrows()
    ]

    recent_daily_city = [
        {
            "date": row["Date"].strftime("%Y-%m-%d"),
            "total_kwh": round(float(row["total_kwh"]), 2),
            "avg_zone_kwh": round(float(row["avg_zone_kwh"]), 2),
            "avg_temp": round(float(row["avg_temp"]), 2),
            "avg_humidity": round(float(row["avg_humidity"]), 2),
            "event_zones": int(row["event_zones"]),
        }
        for _, row in daily_city.tail(14).iterrows()
    ]

    return {
        "disclaimer": SYNTHETIC_DISCLAIMER,
        "kpis": {
            "total_consumption_kwh": round(float(df[TARGET].sum()), 2),
            "avg_daily_consumption_kwh": round(float(df[TARGET].mean()), 2),
            "avg_city_daily_kwh": round(float(daily_city["total_kwh"].mean()), 2),
            "peak_day_city_kwh": round(float(daily_city["total_kwh"].max()), 2),
            "peak_day_date": daily_city.loc[daily_city["total_kwh"].idxmax(), "Date"].strftime("%Y-%m-%d"),
            "highest_zone": {
                "zone_id": str(top_zone["ZoneID"]),
                "avg_daily_kwh": round(float(top_zone["AverageDailyConsumption_kWh"]), 2),
                "total_kwh": round(float(top_zone[TARGET]), 2),
            },
            "lowest_zone": {
                "zone_id": str(low_zone["ZoneID"]),
                "avg_daily_kwh": round(float(low_zone["AverageDailyConsumption_kWh"]), 2),
                "total_kwh": round(float(low_zone[TARGET]), 2),
            },
            "total_records": int(len(df)),
            "unique_dates": int(df["Date"].nunique()),
            "zone_count": int(df["ZoneID"].nunique()),
            "event_records": int((df["SpecialEvent"] == 1).sum()),
            "date_range": {
                "start": df["Date"].min().strftime("%Y-%m-%d"),
                "end": latest_date.strftime("%Y-%m-%d"),
            },
        },
        "model": state.model_info,
        "recent_records": recent_records_list,
        "recent_daily_city": recent_daily_city,
    }


@app.get("/api/zones")
def get_zones(
    zone_id: str | None = Query(default=None, description="Optional specific zone ID"),
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
) -> dict:
    """Return zone-level metrics and optional single-zone daily & monthly breakdown."""
    filtered = _filter_dataframe(state.df, start_date=start_date, end_date=end_date)
    if filtered.empty:
        return {
            "disclaimer": SYNTHETIC_DISCLAIMER,
            "zones": [],
            "selected_zone": zone_id,
            "daily_series": [],
            "monthly_breakdown": [],
        }

    total_city_kwh = float(filtered[TARGET].sum())
    grouped = (
        filtered.groupby("ZoneID", as_index=False)
        .agg(
            avg_daily_kwh=(TARGET, "mean"),
            total_kwh=(TARGET, "sum"),
            min_kwh=(TARGET, "min"),
            max_kwh=(TARGET, "max"),
            std_kwh=(TARGET, "std"),
            avg_temp=("AvgTemperature", "mean"),
            avg_humidity=("Humidity", "mean"),
            event_days=("SpecialEvent", "sum"),
            record_count=(TARGET, "count"),
        )
        .sort_values("avg_daily_kwh", ascending=False)
    )

    zones_list = []
    for _, row in grouped.iterrows():
        z_total = float(row["total_kwh"])
        zones_list.append(
            {
                "zone_id": str(row["ZoneID"]),
                "avg_daily_kwh": round(float(row["avg_daily_kwh"]), 2),
                "total_kwh": round(z_total, 2),
                "min_kwh": round(float(row["min_kwh"]), 2),
                "max_kwh": round(float(row["max_kwh"]), 2),
                "std_kwh": round(float(0.0 if pd.isna(row["std_kwh"]) else row["std_kwh"]), 2),
                "avg_temp": round(float(row["avg_temp"]), 2),
                "avg_humidity": round(float(row["avg_humidity"]), 2),
                "event_days": int(row["event_days"]),
                "record_count": int(row["record_count"]),
                "share_pct": round((z_total / total_city_kwh * 100.0) if total_city_kwh > 0 else 0.0, 2),
            }
        )

    known_zones = sorted(state.df["ZoneID"].unique().tolist())
    active_zone = zone_id.strip().upper() if zone_id else None
    if active_zone and active_zone != "ALL" and active_zone not in known_zones:
        raise HTTPException(status_code=404, detail=f"Unknown zone_id '{active_zone}'.")

    zone_df = (
        filtered[filtered["ZoneID"] == active_zone].copy()
        if active_zone and active_zone != "ALL"
        else filtered.copy()
    )

    if active_zone and active_zone != "ALL":
        daily_series = [
            {
                "date": row["Date"].strftime("%Y-%m-%d"),
                "zone_id": row["ZoneID"],
                "avg_temperature": round(float(row["AvgTemperature"]), 2),
                "humidity": round(float(row["Humidity"]), 2),
                "special_event": int(row["SpecialEvent"]),
                "energy_consumption_kwh": round(float(row[TARGET]), 2),
            }
            for _, row in zone_df.sort_values("Date").iterrows()
        ]
    else:
        agg_daily = (
            zone_df.groupby("Date", as_index=False)
            .agg(
                energy_consumption_kwh=(TARGET, "mean"),
                total_kwh=(TARGET, "sum"),
                avg_temperature=("AvgTemperature", "mean"),
                humidity=("Humidity", "mean"),
                special_event=("SpecialEvent", "max"),
            )
            .sort_values("Date")
        )
        daily_series = [
            {
                "date": row["Date"].strftime("%Y-%m-%d"),
                "zone_id": "ALL",
                "avg_temperature": round(float(row["avg_temperature"]), 2),
                "humidity": round(float(row["humidity"]), 2),
                "special_event": int(row["special_event"]),
                "energy_consumption_kwh": round(float(row["energy_consumption_kwh"]), 2),
                "total_kwh": round(float(row["total_kwh"]), 2),
            }
            for _, row in agg_daily.iterrows()
        ]

    zone_df["Month"] = zone_df["Date"].dt.to_period("M").astype(str)
    monthly_df = (
        zone_df.groupby("Month", as_index=False)
        .agg(
            avg_kwh=(TARGET, "mean"),
            total_kwh=(TARGET, "sum"),
            min_kwh=(TARGET, "min"),
            max_kwh=(TARGET, "max"),
            avg_temp=("AvgTemperature", "mean"),
        )
        .sort_values("Month")
    )
    monthly_breakdown = [
        {
            "month": row["Month"],
            "label": f"{MONTH_NAMES[int(row['Month'].split('-')[1]) - 1]} {row['Month'].split('-')[0]}",
            "avg_kwh": round(float(row["avg_kwh"]), 2),
            "total_kwh": round(float(row["total_kwh"]), 2),
            "min_kwh": round(float(row["min_kwh"]), 2),
            "max_kwh": round(float(row["max_kwh"]), 2),
            "avg_temp": round(float(row["avg_temp"]), 2),
        }
        for _, row in monthly_df.iterrows()
    ]

    return {
        "disclaimer": SYNTHETIC_DISCLAIMER,
        "known_zones": known_zones,
        "selected_zone": active_zone or "ALL",
        "zones": zones_list,
        "daily_series": daily_series,
        "monthly_breakdown": monthly_breakdown,
    }


@app.get("/api/analytics/monthly")
def get_monthly_analytics(
    zone_id: str | None = Query(default=None, description="Comma-separated zones or ALL"),
    start_month: str | None = Query(default=None, description="YYYY-MM"),
    end_month: str | None = Query(default=None, description="YYYY-MM"),
) -> dict:
    """Return month-wise electricity consumption trends across zones."""
    filtered = _filter_dataframe(state.df, zone_id=zone_id)
    if filtered.empty:
        return {
            "disclaimer": SYNTHETIC_DISCLAIMER,
            "months": [],
            "month_labels": [],
            "series": {},
            "city_monthly": [],
        }

    avg_df = monthly_average_consumption(filtered)
    work = filtered.copy()
    work["Month"] = work["Date"].dt.to_period("M").astype(str)
    sum_df = (
        work.groupby(["Month", "ZoneID"], as_index=False)[TARGET]
        .sum()
        .rename(columns={TARGET: "TotalConsumption_kWh"})
    )
    merged = avg_df.merge(sum_df, on=["Month", "ZoneID"])

    if start_month:
        merged = merged[merged["Month"] >= start_month]
        work = work[work["Month"] >= start_month]
    if end_month:
        merged = merged[merged["Month"] <= end_month]
        work = work[work["Month"] <= end_month]

    months = sorted(merged["Month"].unique().tolist())
    month_labels = [
        f"{MONTH_NAMES[int(m.split('-')[1]) - 1]} {m.split('-')[0]}" for m in months
    ]

    series: dict[str, list[dict]] = {}
    for z in sorted(merged["ZoneID"].unique().tolist()):
        z_rows = merged[merged["ZoneID"] == z].set_index("Month")
        series[z] = [
            {
                "month": m,
                "avg_kwh": round(float(z_rows.loc[m, "AverageConsumption_kWh"]), 2) if m in z_rows.index else None,
                "total_kwh": round(float(z_rows.loc[m, "TotalConsumption_kWh"]), 2) if m in z_rows.index else None,
            }
            for m in months
        ]

    city_monthly_df = (
        work.groupby("Month", as_index=False)
        .agg(
            avg_zone_kwh=(TARGET, "mean"),
            total_kwh=(TARGET, "sum"),
            avg_temp=("AvgTemperature", "mean"),
            avg_humidity=("Humidity", "mean"),
            event_count=("SpecialEvent", "sum"),
        )
        .sort_values("Month")
    )
    city_monthly = [
        {
            "month": row["Month"],
            "label": f"{MONTH_NAMES[int(row['Month'].split('-')[1]) - 1]} {row['Month'].split('-')[0]}",
            "avg_zone_kwh": round(float(row["avg_zone_kwh"]), 2),
            "total_kwh": round(float(row["total_kwh"]), 2),
            "avg_temp": round(float(row["avg_temp"]), 2),
            "avg_humidity": round(float(row["avg_humidity"]), 2),
            "event_count": int(row["event_count"]),
        }
        for _, row in city_monthly_df.iterrows()
    ]

    return {
        "disclaimer": SYNTHETIC_DISCLAIMER,
        "months": months,
        "month_labels": month_labels,
        "zones": sorted(merged["ZoneID"].unique().tolist()),
        "series": series,
        "city_monthly": city_monthly,
    }


@app.get("/api/analytics/correlation")
def get_correlation_analytics(
    zone_id: str | None = Query(default=None, description="Optional zone filter"),
) -> dict:
    """Return Pearson correlation matrix strictly for numeric weather/event/consumption columns."""
    filtered = _filter_dataframe(state.df, zone_id=zone_id)
    if len(filtered) < 3:
        raise HTTPException(status_code=400, detail="Insufficient records to compute correlation.")

    corr = correlation_table(filtered)
    features = corr.columns.tolist()
    label_map = {
        "AvgTemperature": "Avg Temperature",
        "Humidity": "Humidity",
        "SpecialEvent": "Special Event",
        "EnergyConsumption (kWh)": "Energy (kWh)",
    }
    labels = [label_map.get(col, col) for col in features]
    matrix = [
        [round(float(corr.iloc[r, c]), 4) for c in range(len(features))]
        for r in range(len(features))
    ]
    heatmap_cells = [
        {
            "x": c,
            "y": r,
            "x_label": labels[c],
            "y_label": labels[r],
            "value": round(float(corr.iloc[r, c]), 3),
        }
        for r in range(len(features))
        for c in range(len(features))
    ]

    return {
        "disclaimer": SYNTHETIC_DISCLAIMER,
        "zone_id": zone_id.upper() if zone_id and zone_id.upper() != "ALL" else "ALL",
        "note": "ZoneID is categorical and intentionally excluded from Pearson correlation.",
        "features": features,
        "labels": labels,
        "matrix": matrix,
        "cells": heatmap_cells,
    }


@app.get("/api/analytics/events")
@app.get("/api/events-comparison")
def get_event_analytics(
    zone_id: str | None = Query(default=None, description="Optional zone filter"),
) -> dict:
    """Return event vs non-event day energy comparison overall and by zone."""
    filtered = _filter_dataframe(state.df, zone_id=zone_id)
    if filtered.empty:
        return {
            "disclaimer": SYNTHETIC_DISCLAIMER,
            "overall": [],
            "uplift_pct": 0.0,
            "by_zone": [],
        }

    overall_df = event_day_comparison(filtered)
    counts = filtered.groupby("SpecialEvent")[TARGET].count().to_dict()
    overall = []
    for _, row in overall_df.iterrows():
        day_type = str(row["DayType"])
        flag = 1 if day_type == "Event day" else 0
        avg_val = float(row["AverageConsumption_kWh"]) if pd.notna(row["AverageConsumption_kWh"]) else 0.0
        overall.append(
            {
                "day_type": day_type,
                "special_event": flag,
                "avg_kwh": round(avg_val, 2),
                "record_count": int(counts.get(flag, 0)),
            }
        )

    normal_avg = next((x["avg_kwh"] for x in overall if x["special_event"] == 0), 0.0)
    event_avg = next((x["avg_kwh"] for x in overall if x["special_event"] == 1), 0.0)
    uplift_pct = ((event_avg - normal_avg) / normal_avg * 100.0) if normal_avg > 0 else 0.0

    by_zone = []
    for z, z_df in filtered.groupby("ZoneID"):
        z_norm = z_df[z_df["SpecialEvent"] == 0][TARGET]
        z_evt = z_df[z_df["SpecialEvent"] == 1][TARGET]
        norm_mean = float(z_norm.mean()) if not z_norm.empty else 0.0
        evt_mean = float(z_evt.mean()) if not z_evt.empty else 0.0
        diff = evt_mean - norm_mean
        pct = (diff / norm_mean * 100.0) if norm_mean > 0 and not z_evt.empty else 0.0
        by_zone.append(
            {
                "zone_id": z,
                "normal_avg_kwh": round(norm_mean, 2),
                "event_avg_kwh": round(evt_mean, 2),
                "normal_count": int(len(z_norm)),
                "event_count": int(len(z_evt)),
                "diff_kwh": round(diff, 2),
                "pct_diff": round(pct, 2),
            }
        )
    by_zone.sort(key=lambda item: item["zone_id"])

    return {
        "disclaimer": SYNTHETIC_DISCLAIMER,
        "overall": overall,
        "uplift_kwh": round(event_avg - normal_avg, 2),
        "uplift_pct": round(uplift_pct, 2),
        "by_zone": by_zone,
    }


@app.get("/api/analytics/model-performance")
def get_model_performance(
    zone_id: str | None = Query(default=None, description="Optional zone filter"),
) -> dict:
    """Return actual vs predicted energy consumption from the saved Random Forest test split."""
    eval_df = state.test_eval_df
    if zone_id and zone_id.upper() != "ALL":
        zones = [z.strip().upper() for z in zone_id.split(",") if z.strip()]
        eval_df = eval_df[eval_df["ZoneID"].isin(zones)]

    if eval_df.empty:
        return {
            "disclaimer": SYNTHETIC_DISCLAIMER,
            "model_info": state.model_info,
            "series": [],
            "daily_city_series": [],
        }

    records = [
        {
            "date": row["Date"].strftime("%Y-%m-%d"),
            "zone_id": row["ZoneID"],
            "actual_kwh": round(float(row[TARGET]), 2),
            "predicted_kwh": round(float(row["PredictedConsumption_kWh"]), 2),
            "residual_kwh": round(float(row["Residual_kWh"]), 2),
            "avg_temperature": round(float(row["AvgTemperature"]), 2),
            "special_event": int(row["SpecialEvent"]),
        }
        for _, row in eval_df.sort_values(["Date", "ZoneID"]).iterrows()
    ]

    daily_agg = (
        eval_df.groupby("Date", as_index=False)
        .agg(
            actual_kwh=(TARGET, "mean"),
            predicted_kwh=("PredictedConsumption_kWh", "mean"),
            total_actual_kwh=(TARGET, "sum"),
            total_predicted_kwh=("PredictedConsumption_kWh", "sum"),
        )
        .sort_values("Date")
    )
    daily_city_series = [
        {
            "date": row["Date"].strftime("%Y-%m-%d"),
            "actual_kwh": round(float(row["actual_kwh"]), 2),
            "predicted_kwh": round(float(row["predicted_kwh"]), 2),
            "total_actual_kwh": round(float(row["total_actual_kwh"]), 2),
            "total_predicted_kwh": round(float(row["total_predicted_kwh"]), 2),
        }
        for _, row in daily_agg.iterrows()
    ]

    return {
        "disclaimer": SYNTHETIC_DISCLAIMER,
        "model_info": state.model_info,
        "series": records,
        "daily_city_series": daily_city_series,
    }


@app.get("/api/dataset")
def get_dataset(
    search: str | None = Query(default=None),
    zone_id: str | None = Query(default=None),
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    special_event: int | None = Query(default=None, ge=0, le=1),
    sort_by: Literal[
        "Date",
        "ZoneID",
        "AvgTemperature",
        "Humidity",
        "SpecialEvent",
        "EnergyConsumption (kWh)",
    ] = Query(default="Date"),
    sort_dir: Literal["asc", "desc"] = Query(default="desc"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=200),
) -> dict:
    """Return paginated, filtered dataset records and summary statistics."""
    filtered = _filter_dataframe(
        state.df,
        zone_id=zone_id,
        start_date=start_date,
        end_date=end_date,
        special_event=special_event,
        search=search,
    )
    total_count = int(len(filtered))
    total_pages = max(1, (total_count + page_size - 1) // page_size)
    safe_page = min(page, total_pages)

    sorted_df = filtered.sort_values(
        by=[sort_by, "ZoneID"] if sort_by != "ZoneID" else ["ZoneID", "Date"],
        ascending=(sort_dir == "asc"),
    )
    offset = (safe_page - 1) * page_size
    page_df = sorted_df.iloc[offset : offset + page_size]

    rows = [
        {
            "date": row["Date"].strftime("%Y-%m-%d"),
            "zone_id": row["ZoneID"],
            "avg_temperature": round(float(row["AvgTemperature"]), 2),
            "humidity": round(float(row["Humidity"]), 2),
            "special_event": int(row["SpecialEvent"]),
            "energy_consumption_kwh": round(float(row[TARGET]), 2),
        }
        for _, row in page_df.iterrows()
    ]

    summary = {
        "total_records": total_count,
        "avg_consumption_kwh": round(float(filtered[TARGET].mean()), 2) if total_count > 0 else 0.0,
        "total_consumption_kwh": round(float(filtered[TARGET].sum()), 2) if total_count > 0 else 0.0,
        "avg_temperature": round(float(filtered["AvgTemperature"].mean()), 2) if total_count > 0 else 0.0,
        "avg_humidity": round(float(filtered["Humidity"].mean()), 2) if total_count > 0 else 0.0,
        "event_count": int((filtered["SpecialEvent"] == 1).sum()) if total_count > 0 else 0,
    }

    return {
        "disclaimer": SYNTHETIC_DISCLAIMER,
        "records": rows,
        "pagination": {
            "page": safe_page,
            "page_size": page_size,
            "total_records": total_count,
            "total_pages": total_pages,
        },
        "summary": summary,
        "known_zones": sorted(state.df["ZoneID"].unique().tolist()),
        "date_bounds": {
            "min": state.df["Date"].min().strftime("%Y-%m-%d"),
            "max": state.df["Date"].max().strftime("%Y-%m-%d"),
        },
    }


@app.get("/api/dataset/export")
def export_dataset_csv(
    search: str | None = Query(default=None),
    zone_id: str | None = Query(default=None),
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    special_event: int | None = Query(default=None, ge=0, le=1),
) -> Response:
    """Download the filtered dataset as a CSV file."""
    filtered = _filter_dataframe(
        state.df,
        zone_id=zone_id,
        start_date=start_date,
        end_date=end_date,
        special_event=special_event,
        search=search,
    )
    export_df = filtered.copy()
    export_df["Date"] = export_df["Date"].dt.strftime("%Y-%m-%d")
    csv_text = export_df.to_csv(index=False)
    return Response(
        content=csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="enerlytics_filtered_dataset.csv"'},
    )


def _predict_single(
    zone_id: str,
    temperature: float,
    humidity: float,
    special_event: int,
    forecast_date: date,
) -> float:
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
    prediction = float(state.model.predict(row)[0])
    return max(0.0, prediction)


@app.post("/api/predict")
def predict_demand(payload: PredictionRequest) -> dict:
    """Predict electricity demand using the saved Random Forest pipeline."""
    known_zones = state.model_info.get("known_zones", [])
    if payload.zone_id not in known_zones:
        raise HTTPException(
            status_code=422,
            detail=f"Unknown ZoneID '{payload.zone_id}'. Choose one of: {', '.join(known_zones)}",
        )

    target_date = payload.forecast_date or (date.today() + timedelta(days=1))
    predicted_kwh = _predict_single(
        zone_id=payload.zone_id,
        temperature=payload.temperature,
        humidity=payload.humidity,
        special_event=payload.special_event,
        forecast_date=target_date,
    )

    # Counterfactual comparison (normal vs special event) with the real trained model
    normal_pred = _predict_single(payload.zone_id, payload.temperature, payload.humidity, 0, target_date)
    event_pred = _predict_single(payload.zone_id, payload.temperature, payload.humidity, 1, target_date)

    # Zone historical baseline from the actual dataset
    zone_df = state.df[state.df["ZoneID"] == payload.zone_id]
    zone_avg_kwh = float(zone_df[TARGET].mean())
    zone_max_kwh = float(zone_df[TARGET].max())
    zone_min_kwh = float(zone_df[TARGET].min())

    # Temperature sensitivity curve around input temperature using the real trained model
    temp_offsets = [-6, -4, -2, 0, 2, 4, 6]
    sensitivity_rows = []
    valid_temps = []
    for offset in temp_offsets:
        t = round(float(np.clip(payload.temperature + offset, -20.0, 60.0)), 1)
        if t not in valid_temps:
            valid_temps.append(t)
    sensitivity_df = pd.DataFrame(
        [
            {
                "ZoneID": payload.zone_id,
                "AvgTemperature": t,
                "Humidity": float(payload.humidity),
                "SpecialEvent": int(payload.special_event),
                "DayOfYear": target_date.timetuple().tm_yday,
                "Month": target_date.month,
                "DayOfWeek": target_date.weekday(),
                "IsWeekend": int(target_date.weekday() >= 5),
            }
            for t in valid_temps
        ],
        columns=ALL_FEATURES,
    )
    sensitivity_preds = np.maximum(0.0, state.model.predict(sensitivity_df))
    for t, p in zip(valid_temps, sensitivity_preds):
        sensitivity_rows.append(
            {
                "temperature": t,
                "predicted_kwh": round(float(p), 2),
                "is_selected": abs(t - payload.temperature) < 0.05,
            }
        )

    # All-zones comparison under the exact same weather & event inputs using the real model
    all_zones_df = pd.DataFrame(
        [
            {
                "ZoneID": z,
                "AvgTemperature": float(payload.temperature),
                "Humidity": float(payload.humidity),
                "SpecialEvent": int(payload.special_event),
                "DayOfYear": target_date.timetuple().tm_yday,
                "Month": target_date.month,
                "DayOfWeek": target_date.weekday(),
                "IsWeekend": int(target_date.weekday() >= 5),
            }
            for z in known_zones
        ],
        columns=ALL_FEATURES,
    )
    all_zones_preds = np.maximum(0.0, state.model.predict(all_zones_df))
    zone_predictions = [
        {
            "zone_id": z,
            "predicted_kwh": round(float(p), 2),
            "is_selected": z == payload.zone_id,
        }
        for z, p in zip(known_zones, all_zones_preds)
    ]

    delta_vs_avg = predicted_kwh - zone_avg_kwh
    delta_vs_avg_pct = (delta_vs_avg / zone_avg_kwh * 100.0) if zone_avg_kwh > 0 else 0.0

    return {
        "disclaimer": SYNTHETIC_DISCLAIMER,
        "prediction": {
            "zone_id": payload.zone_id,
            "forecast_date": target_date.isoformat(),
            "predicted_kwh": round(predicted_kwh, 2),
            "is_weekend": bool(target_date.weekday() >= 5),
            "day_of_week": target_date.strftime("%A"),
        },
        "inputs": {
            "zone_id": payload.zone_id,
            "temperature": payload.temperature,
            "humidity": payload.humidity,
            "special_event": payload.special_event,
            "forecast_date": target_date.isoformat(),
        },
        "context": {
            "zone_historical_avg_kwh": round(zone_avg_kwh, 2),
            "zone_historical_min_kwh": round(zone_min_kwh, 2),
            "zone_historical_max_kwh": round(zone_max_kwh, 2),
            "delta_vs_zone_avg_kwh": round(delta_vs_avg, 2),
            "delta_vs_zone_avg_pct": round(delta_vs_avg_pct, 2),
            "normal_day_estimate_kwh": round(normal_pred, 2),
            "event_day_estimate_kwh": round(event_pred, 2),
            "event_impact_kwh": round(event_pred - normal_pred, 2),
        },
        "sensitivity_curve": sensitivity_rows,
        "zone_comparison": zone_predictions,
        "model": {
            "model_name": state.model_info.get("model_name"),
            "mae_kwh": round(float(state.model_info.get("metrics", {}).get("mae_kwh", 0.0)), 2),
            "r2": round(float(state.model_info.get("metrics", {}).get("r2", 0.0)), 4),
        },
    }
