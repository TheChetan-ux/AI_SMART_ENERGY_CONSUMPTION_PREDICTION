from __future__ import annotations

import os
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from flask import Flask, jsonify
from flask_cors import CORS

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from model.train_model import ALL_FEATURES, load_and_process_data

DATASET_PATH = ROOT / "dataset" / "electricity_city_demand.csv"
MODEL_CANDIDATES = [
    ROOT / "model.pkl",
    ROOT / "energy_model.h5",
    ROOT / "model" / "model.pkl",
    ROOT / "model" / "energy_model.h5",
]

CITY_LOCATIONS = {
    "Agartala": [23.8315, 91.2868],
    "Agra": [27.1767, 78.0081],
    "Aizawl": [23.7271, 92.7176],
    "Amritsar": [31.6340, 74.8723],
    "Aurangabad": [19.8762, 75.3433],
    "Bangalore": [12.9716, 77.5946],
    "Belagavi": [15.8497, 74.4977],
    "Chandigarh": [30.7333, 76.7794],
    "Chennai": [13.0827, 80.2707],
    "Davanagere": [14.4644, 75.9218],
    "Delhi": [28.6139, 77.2090],
    "Gwalior": [26.2183, 78.1828],
    "Hyderabad": [17.3850, 78.4867],
    "Indore": [22.7196, 75.8577],
    "Jabalpur": [23.1815, 79.9864],
    "Jaipur": [26.9124, 75.7873],
    "Jhansi": [25.4484, 78.5685],
    "Kakinada": [16.9891, 82.2475],
    "Kanpur": [26.4499, 80.3319],
    "Karimnagar": [18.4386, 79.1288],
    "Kohima": [25.6751, 94.1086],
    "Kolkata": [22.5726, 88.3639],
    "Kota": [25.2138, 75.8648],
    "Madurai": [9.9252, 78.1198],
    "Mumbai": [19.0760, 72.8777],
    "Muzaffarpur": [26.1209, 85.3647],
    "Nagpur": [21.1458, 79.0882],
    "Pimpri Chinchwad": [18.6298, 73.7997],
    "Raipur": [21.2514, 81.6296],
    "Salem": [11.6643, 78.1460],
    "Satna": [24.6005, 80.8322],
    "Shillong": [25.5788, 91.8933],
    "Shivamogga": [13.9299, 75.5681],
    "Solapur": [17.6599, 75.9064],
    "Srinagar": [34.0837, 74.7973],
    "Thanjavur": [10.7870, 79.1378],
    "Thoothukudi": [8.7642, 78.1348],
    "Tiruchirappalli": [10.7905, 78.7047],
    "Tirupati": [13.6288, 79.4192],
    "Udaipur": [24.5854, 73.7125],
    "Vadodara": [22.3072, 73.1812],
    "Varanasi": [25.3176, 82.9739],
    "Visakhapatnam": [17.6868, 83.2185],
    "Warangal": [17.9689, 79.5941],
}


@dataclass
class AppState:
    model: Any
    processed_df: pd.DataFrame
    city_payloads: dict[str, dict[str, Any]]
    forecasts: dict[str, list[dict[str, Any]]]
    cities: list[str]
    grid_connections: list[dict[str, str]]
    model_source: str
    model_metrics: dict[str, Any]


def _normalize_city_name(raw_city: str) -> str:
    city = " ".join(str(raw_city).strip().split())
    aliases = {
        "Aurangabad Maharashtra (Total Consumption/Month)": "Aurangabad",
        "Belagavi csd -1": "Belagavi",
        "Bengaluru": "Bangalore",
        "Bombay": "Mumbai",
        "Calcutta": "Kolkata",
        "Chandigarh (in MU)": "Chandigarh",
        "Jaipur-C-I": "Jaipur",
        "Jaipur-C-II": "Jaipur",
        "Jaipur-C-III": "Jaipur",
        "Jaipur-C-IV": "Jaipur",
        "KOTA": "Kota",
        "Kanpur Nagar": "Kanpur",
        "NDMC": "Delhi",
        "New Town Kolkata": "Kolkata",
        "Raipur city": "Raipur",
        "Solapur Smart City": "Solapur",
        "srinagar": "Srinagar",
    }
    return aliases.get(city, city)


def _build_grid_connections(cities: list[str]) -> list[dict[str, str]]:
    if len(cities) < 2:
        return []

    def distance(city_a: str, city_b: str) -> float:
        lat_a, lng_a = CITY_LOCATIONS[city_a]
        lat_b, lng_b = CITY_LOCATIONS[city_b]
        return float(((lat_a - lat_b) ** 2 + (lng_a - lng_b) ** 2) ** 0.5)

    unique_edges: set[tuple[str, str]] = set()
    for city in cities:
        nearest = sorted(
            (candidate for candidate in cities if candidate != city),
            key=lambda candidate: distance(city, candidate),
        )[:2]
        for neighbor in nearest:
            unique_edges.add(tuple(sorted((city, neighbor))))

    return [{"from": source, "to": target} for source, target in sorted(unique_edges)]


def load_dataset(dataset_path: Path) -> pd.DataFrame:
    df, _ = load_and_process_data(dataset_path)
    df = df.copy()
    df["city"] = df["city"].map(_normalize_city_name)
    df = df[df["city"].isin(CITY_LOCATIONS)].copy()
    value_columns = [
        "demand",
        "temperature",
        "humidity",
        "day_of_week",
        "month",
        "year",
        "is_weekend",
        "previous_demand",
        "demand_last_7_days",
        "rolling_average_demand",
        "demand_std_7",
        "trend_index",
        "month_sin",
        "month_cos",
        "day_sin",
        "day_cos",
        "city_mean_demand",
    ]
    df = df.groupby(["city", "date"], as_index=False)[value_columns].mean()
    df = df.sort_values(["city", "date"]).reset_index(drop=True)
    return df


def load_model() -> tuple[Any, str, dict[str, Any]]:
    for candidate in MODEL_CANDIDATES:
        if not candidate.exists():
            continue
        if candidate.suffix == ".pkl":
            loaded = joblib.load(candidate)
            if isinstance(loaded, dict) and "model" in loaded:
                return loaded["model"], str(candidate), loaded.get("metrics", {})
            return loaded, str(candidate), {}
        if candidate.suffix == ".h5":
            try:
                from tensorflow.keras.models import load_model as keras_load_model
            except ImportError as exc:
                raise RuntimeError(
                    "Found energy_model.h5 but TensorFlow is not installed."
                ) from exc
            return keras_load_model(candidate), str(candidate), {}
    searched = ", ".join(str(path) for path in MODEL_CANDIDATES)
    raise FileNotFoundError(f"No trained model artifact found. Searched: {searched}")


def _extract_feature_names(model: Any) -> list[str]:
    if hasattr(model, "feature_names_in_"):
        return [str(name) for name in model.feature_names_in_]
    return ALL_FEATURES


def _predict_model(model: Any, features: pd.DataFrame) -> float:
    if hasattr(model, "predict"):
        prediction = model.predict(features)
        if isinstance(prediction, (list, tuple)):
            return float(np.asarray(prediction).reshape(-1)[0])
        return float(np.asarray(prediction).reshape(-1)[0])
    raise TypeError("Loaded model does not expose a predict method.")


def generate_forecasts(model: Any, df: pd.DataFrame, days: int = 14) -> dict[str, list[dict[str, Any]]]:
    feature_names = _extract_feature_names(model)
    forecasts: dict[str, list[dict[str, Any]]] = {}

    for city, city_df in df.groupby("city"):
        city_df = city_df.sort_values("date").copy()
        latest_date = city_df["date"].max()
        demand_history = city_df["demand"].astype(float).tolist()
        rolling_temperature = float(city_df["temperature"].tail(7).mean())
        rolling_humidity = float(city_df["humidity"].tail(7).mean())
        city_mean = float(city_df["city_mean_demand"].iloc[-1])
        trend_index = int(city_df["trend_index"].max())
        city_forecast: list[dict[str, Any]] = []

        for day_offset in range(1, days + 1):
            future_date = latest_date + pd.Timedelta(days=day_offset)
            previous_demand = float(demand_history[-1])
            rolling_mean = float(np.mean(demand_history[-7:]))
            demand_std_7 = float(np.std(demand_history[-7:])) if len(demand_history) > 1 else 0.0
            trend_index += 1
            feature_row = {
                "city": city,
                "day_of_week": int(future_date.dayofweek),
                "month": int(future_date.month),
                "year": int(future_date.year),
                "temperature": rolling_temperature,
                "humidity": rolling_humidity,
                "is_weekend": int(future_date.dayofweek >= 5),
                "previous_demand": previous_demand,
                "demand_last_7_days": rolling_mean,
                "rolling_average_demand": rolling_mean,
                "demand_std_7": demand_std_7,
                "trend_index": trend_index,
                "month_sin": float(np.sin(2 * np.pi * future_date.month / 12)),
                "month_cos": float(np.cos(2 * np.pi * future_date.month / 12)),
                "day_sin": float(np.sin(2 * np.pi * future_date.dayofweek / 7)),
                "day_cos": float(np.cos(2 * np.pi * future_date.dayofweek / 7)),
                "city_mean_demand": city_mean,
            }
            model_frame = pd.DataFrame([{name: feature_row.get(name, 0) for name in feature_names}])
            predicted_demand = max(0.0, _predict_model(model, model_frame))
            demand_history.append(predicted_demand)
            city_forecast.append(
                {
                    "date": future_date.strftime("%Y-%m-%d"),
                    "day": future_date.strftime("%d %b"),
                    "demand": round(predicted_demand, 2),
                }
            )

        forecasts[city] = city_forecast

    return forecasts


def _seasonal_insight(model: Any, city: str, city_df: pd.DataFrame) -> dict[str, Any]:
    latest = city_df.sort_values("date").iloc[-1]
    base_temperature = float(city_df["temperature"].tail(7).mean())
    base_humidity = float(city_df["humidity"].tail(7).mean())
    previous_demand = float(latest["demand"])
    rolling_mean = float(city_df["demand"].tail(7).mean())
    demand_std_7 = float(city_df["demand"].tail(7).std(ddof=0) or 0.0)
    trend_index = int(latest["trend_index"]) + 1
    city_mean = float(latest["city_mean_demand"])
    feature_names = _extract_feature_names(model)

    seasons = {
        "winter": {"month": 1, "temperature": base_temperature - 5.0, "humidity": base_humidity - 6.0},
        "summer": {"month": 5, "temperature": base_temperature + 6.0, "humidity": base_humidity - 3.0},
        "monsoon": {"month": 8, "temperature": base_temperature + 1.5, "humidity": base_humidity + 12.0},
    }

    predictions: dict[str, float] = {}
    for offset, (season, config) in enumerate(seasons.items(), start=1):
        month = int(config["month"])
        day_of_week = offset % 7
        feature_row = {
            "city": city,
            "temperature": float(config["temperature"]),
            "humidity": float(max(20.0, min(95.0, config["humidity"]))),
            "day_of_week": day_of_week,
            "month": month,
            "year": int(latest["year"]),
            "is_weekend": int(day_of_week >= 5),
            "previous_demand": previous_demand,
            "demand_last_7_days": rolling_mean,
            "rolling_average_demand": rolling_mean,
            "demand_std_7": demand_std_7,
            "trend_index": trend_index + offset,
            "month_sin": float(np.sin(2 * np.pi * month / 12)),
            "month_cos": float(np.cos(2 * np.pi * month / 12)),
            "day_sin": float(np.sin(2 * np.pi * day_of_week / 7)),
            "day_cos": float(np.cos(2 * np.pi * day_of_week / 7)),
            "city_mean_demand": city_mean,
        }
        frame = pd.DataFrame([{name: feature_row.get(name, 0) for name in feature_names}])
        predictions[season] = max(0.0, _predict_model(model, frame))

    summer_vs_winter = predictions["summer"] - predictions["winter"]
    monsoon_vs_summer = predictions["monsoon"] - predictions["summer"]
    winter_base = predictions["winter"] if predictions["winter"] else 1.0
    summer_base = predictions["summer"] if predictions["summer"] else 1.0
    summer_word = "increase" if summer_vs_winter >= 0 else "decrease"
    monsoon_word = "increase" if monsoon_vs_summer >= 0 else "decrease"

    return {
        "summary": (
            f"When conditions shift from winter to summer, demand is estimated to {summer_word} by "
            f"{abs(summer_vs_winter):.0f} units ({abs(summer_vs_winter) / winter_base * 100:.1f}%). "
            f"During monsoon conditions, demand is estimated to {monsoon_word} by "
            f"{abs(monsoon_vs_summer):.0f} units ({abs(monsoon_vs_summer) / summer_base * 100:.1f}%) "
            f"relative to summer."
        ),
        "winter_demand": round(predictions["winter"], 2),
        "summer_demand": round(predictions["summer"], 2),
        "monsoon_demand": round(predictions["monsoon"], 2),
        "summer_vs_winter_change": round(summer_vs_winter, 2),
        "monsoon_vs_summer_change": round(monsoon_vs_summer, 2),
    }


def _history_payload(city_df: pd.DataFrame) -> list[dict[str, Any]]:
    history_df = city_df.sort_values("date").tail(14).copy()
    if history_df.empty:
        return []
    latest_date = history_df["date"].max()
    first_date = latest_date - pd.Timedelta(hours=23)
    baseline = float(history_df["demand"].mean())
    swing = max(float(history_df["demand"].std(ddof=0) or 0.0), baseline * 0.02)

    history: list[dict[str, Any]] = []
    for hour in range(24):
        timestamp = first_date + pd.Timedelta(hours=hour)
        demand = baseline + np.sin((hour / 24) * 2 * np.pi) * swing
        history.append({"time": timestamp.strftime("%H:00"), "demand": round(float(demand), 2)})
    return history


def _temperature_payload(city_df: pd.DataFrame) -> list[dict[str, Any]]:
    baseline_temp = float(city_df["temperature"].tail(14).mean())
    baseline_demand = float(city_df["demand"].tail(14).mean())
    swing = max(float(city_df["demand"].tail(14).std(ddof=0) or 0.0), baseline_demand * 0.02)

    temperature_series: list[dict[str, Any]] = []
    for hour in range(24):
        temp = baseline_temp + np.sin(((hour - 6) / 24) * 2 * np.pi) * 4.5
        demand = baseline_demand + np.sin((hour / 24) * 2 * np.pi) * swing
        temperature_series.append(
            {"time": f"{hour:02d}:00", "temp": round(float(temp), 1), "demand": round(float(demand), 2)}
        )
    return temperature_series


def _build_city_payloads(
    model: Any,
    df: pd.DataFrame,
    forecasts: dict[str, list[dict[str, Any]]],
) -> dict[str, dict[str, Any]]:
    payloads: dict[str, dict[str, Any]] = {}
    for city, city_df in df.groupby("city"):
        city_df = city_df.sort_values("date").copy()
        average_demand = float(city_df["demand"].mean())
        current_demand = float(city_df["demand"].iloc[-1])
        peak_day = int(city_df["date"].dt.dayofweek.mode().iloc[0])
        low_day = int(city_df["date"].dt.dayofweek.min())
        location = CITY_LOCATIONS[city]

        payloads[city] = {
            "city": city,
            "lat": location[0],
            "lng": location[1],
            "current_demand": round(current_demand, 2),
            "average_demand": round(average_demand, 2),
            "peak_time": f"{18 + (peak_day % 3):02d}:00",
            "low_time": f"{2 + (low_day % 3):02d}:00",
            "history": _history_payload(city_df),
            "temperature": _temperature_payload(city_df),
            "seasonal_insight": _seasonal_insight(model, city, city_df),
            "forecast_14_days": forecasts.get(city, []),
        }
    return payloads


def build_state() -> AppState:
    model, model_source, model_metrics = load_model()
    processed_df = load_dataset(DATASET_PATH)
    forecasts = generate_forecasts(model, processed_df, days=14)
    city_payloads = _build_city_payloads(model, processed_df, forecasts)
    cities = sorted(city_payloads.keys())
    grid_connections = _build_grid_connections(cities)
    return AppState(
        model=model,
        processed_df=processed_df,
        city_payloads=city_payloads,
        forecasts=forecasts,
        cities=cities,
        grid_connections=grid_connections,
        model_source=model_source,
        model_metrics=model_metrics,
    )


app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}})
app.config["JSON_SORT_KEYS"] = False
STATE = build_state()


@app.route("/", methods=["GET"])
def index():
    return jsonify(
        {
            "status": "ok",
            "message": "Smart City Electricity Demand Forecasting API",
            "model_source": STATE.model_source,
            "model_metrics": STATE.model_metrics,
            "cities": STATE.cities,
        }
    )


@app.route("/cities", methods=["GET"])
def cities():
    return jsonify(STATE.cities)


@app.route("/city/<city_name>", methods=["GET"])
def city_detail(city_name: str):
    for city, payload in STATE.city_payloads.items():
        if city.lower() == city_name.lower():
            return jsonify(payload)
    return jsonify({"error": f"City '{city_name}' not found"}), 404


@app.route("/grid", methods=["GET"])
def grid():
    return jsonify({"connections": STATE.grid_connections})


@app.route("/city-locations", methods=["GET"])
def city_locations():
    available_locations = {city: CITY_LOCATIONS[city] for city in STATE.cities}
    return jsonify(available_locations)


@app.route("/forecast", methods=["GET"])
def forecast():
    return jsonify(STATE.forecasts)


if __name__ == "__main__":
    port = int(os.getenv("PORT", "5000"))
    app.run(debug=False, host="0.0.0.0", port=port)
