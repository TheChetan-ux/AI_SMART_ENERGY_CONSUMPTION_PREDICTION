from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List, Tuple

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder
from sklearn.compose import TransformedTargetRegressor


REQUIRED_COLUMNS = ["Date", "City", "Demand", "Temperature", "Humidity"]
CATEGORICAL_FEATURES = ["city"]
NUMERIC_FEATURES = [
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
ALL_FEATURES = CATEGORICAL_FEATURES + NUMERIC_FEATURES


@dataclass
class ForecastArtifacts:
    model: Any
    processed_df: pd.DataFrame
    city_analytics: Dict[str, Dict]
    forecast_df: pd.DataFrame
    metrics: Dict[str, float]
    overview: Dict
    cleaning_summary: Dict[str, Any]


def _find_col(columns: List[str], match_tokens: Tuple[str, ...]) -> str | None:
    lowered = {c: c.strip().lower() for c in columns}
    for original, lc in lowered.items():
        if all(token in lc for token in match_tokens):
            return original
    return None


def _normalize_schema(raw_df: pd.DataFrame) -> pd.DataFrame:
    df = raw_df.copy()
    df.columns = [c.strip() for c in df.columns]

    if all(c in df.columns for c in REQUIRED_COLUMNS):
        out = df[REQUIRED_COLUMNS].copy()
        out.rename(
            columns={
                "Date": "date",
                "City": "city",
                "Demand": "demand",
                "Temperature": "temperature",
                "Humidity": "humidity",
            },
            inplace=True,
        )
        return out

    city_col = _find_col(list(df.columns), ("city",)) or "City"
    demand_col = (
        _find_col(list(df.columns), ("total", "consumption"))
        or _find_col(list(df.columns), ("demand",))
        or "Demand"
    )
    date_col = _find_col(list(df.columns), ("date",))
    year_col = _find_col(list(df.columns), ("year",))
    temp_col = _find_col(list(df.columns), ("temp",))
    humidity_col = _find_col(list(df.columns), ("humidity",))

    missing = [c for c in [city_col, demand_col] if c not in df.columns]
    if missing:
        raise ValueError(
            "Dataset must include either Date/City/Demand/Temperature/Humidity or at least city and demand-like columns."
        )

    out = pd.DataFrame()
    out["city"] = df[city_col].astype(str)
    out["demand"] = pd.to_numeric(df[demand_col], errors="coerce")

    if date_col and date_col in df.columns:
        out["date"] = pd.to_datetime(df[date_col], errors="coerce")
    elif year_col and year_col in df.columns:
        year_series = (
            df[year_col].astype(str).str.extract(r"(\d{4})")[0].fillna("2020").astype(int)
        )
        out["date"] = pd.to_datetime(year_series.astype(str) + "-01-01", errors="coerce")
    else:
        out["date"] = pd.date_range("2020-01-01", periods=len(df), freq="D")

    if temp_col and temp_col in df.columns:
        out["temperature"] = pd.to_numeric(df[temp_col], errors="coerce")
    else:
        out["temperature"] = 22 + (out["date"].dt.month.fillna(1) % 12) * 1.2

    if humidity_col and humidity_col in df.columns:
        out["humidity"] = pd.to_numeric(df[humidity_col], errors="coerce")
    else:
        out["humidity"] = 48 + (out["date"].dt.month.fillna(1) % 12) * 1.8

    return out


def _cap_outliers(series: pd.Series, q1: float = 0.01, q2: float = 0.99) -> pd.Series:
    lo, hi = series.quantile(q1), series.quantile(q2)
    return series.clip(lower=lo, upper=hi)


def load_and_process_data(dataset_path: str | Path) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    raw = pd.read_csv(dataset_path)
    df = _normalize_schema(raw)

    initial_rows = len(df)

    df["city"] = (
        df["city"].astype(str).str.strip().str.replace(r"\s+", " ", regex=True)
    )
    df["date"] = pd.to_datetime(df["date"], errors="coerce")
    df["demand"] = pd.to_numeric(df["demand"], errors="coerce")
    df["temperature"] = pd.to_numeric(df["temperature"], errors="coerce")
    df["humidity"] = pd.to_numeric(df["humidity"], errors="coerce")

    df = df.dropna(subset=["city", "date", "demand"])
    df = df[df["city"] != ""]
    dropped_invalid = initial_rows - len(df)

    # Merge duplicate city-date records by averaging numeric columns.
    if df.duplicated(subset=["city", "date"]).any():
        df = (
            df.groupby(["city", "date"], as_index=False)[["demand", "temperature", "humidity"]]
            .mean()
        )

    df = df.sort_values(["city", "date"]).reset_index(drop=True)

    # Fill weather gaps city-wise, then global fallback.
    for col in ["temperature", "humidity"]:
        df[col] = df.groupby("city")[col].transform(lambda s: s.interpolate(limit_direction="both"))
        df[col] = df[col].fillna(df[col].median())

    # Clip demand outliers city-wise to reduce one-off spikes.
    df["demand"] = df.groupby("city")["demand"].transform(_cap_outliers)

    df["day_of_week"] = df["date"].dt.dayofweek
    df["month"] = df["date"].dt.month
    df["year"] = df["date"].dt.year
    df["is_weekend"] = (df["day_of_week"] >= 5).astype(int)

    city_group = df.groupby("city", group_keys=False)
    df["previous_demand"] = city_group["demand"].shift(1)
    df["demand_last_7_days"] = city_group["demand"].shift(1).rolling(7, min_periods=1).mean()
    df["rolling_average_demand"] = city_group["demand"].rolling(7, min_periods=1).mean().reset_index(level=0, drop=True)
    df["demand_std_7"] = city_group["demand"].rolling(7, min_periods=2).std().reset_index(level=0, drop=True)
    df["trend_index"] = city_group.cumcount() + 1

    df["month_sin"] = np.sin(2 * np.pi * df["month"] / 12)
    df["month_cos"] = np.cos(2 * np.pi * df["month"] / 12)
    df["day_sin"] = np.sin(2 * np.pi * df["day_of_week"] / 7)
    df["day_cos"] = np.cos(2 * np.pi * df["day_of_week"] / 7)
    df["city_mean_demand"] = df.groupby("city")["demand"].transform("mean")

    lag_cols = ["previous_demand", "demand_last_7_days", "rolling_average_demand", "demand_std_7"]
    df[lag_cols] = df[lag_cols].groupby(df["city"]).transform(lambda s: s.fillna(s.median()))
    for col in lag_cols:
        df[col] = df[col].fillna(df["demand"])

    cleaned_rows = len(df)
    city_counts = df.groupby("city").size()
    single_record_cities = int((city_counts <= 1).sum())
    summary = {
        "initial_rows": int(initial_rows),
        "cleaned_rows": int(cleaned_rows),
        "dropped_invalid_rows": int(dropped_invalid),
        "cities_count": int(df["city"].nunique()),
        "single_record_cities": single_record_cities,
        "date_range": {
            "start": df["date"].min().strftime("%Y-%m-%d"),
            "end": df["date"].max().strftime("%Y-%m-%d"),
        },
    }

    return df, summary


def compute_city_analytics(df: pd.DataFrame) -> Dict[str, Dict]:
    result: Dict[str, Dict] = {}
    for city, gdf in df.groupby("city"):
        gdf = gdf.sort_values("date")
        peak_idx = gdf["demand"].idxmax()
        low_idx = gdf["demand"].idxmin()
        result[city] = {
            "average_demand": float(gdf["demand"].mean()),
            "max_demand": float(gdf["demand"].max()),
            "min_demand": float(gdf["demand"].min()),
            "peak_date": gdf.loc[peak_idx, "date"].strftime("%Y-%m-%d"),
            "low_date": gdf.loc[low_idx, "date"].strftime("%Y-%m-%d"),
            "total_consumption": float(gdf["demand"].sum()),
            "demand_history": [
                {
                    "date": row["date"].strftime("%Y-%m-%d"),
                    "demand": float(row["demand"]),
                    "temperature": float(row["temperature"]),
                    "humidity": float(row["humidity"]),
                }
                for _, row in gdf.iterrows()
            ],
        }
    return result


def compute_overview(df: pd.DataFrame) -> Dict:
    city_total = df.groupby("city")["demand"].sum().sort_values(ascending=False)
    demand_trend = df.groupby("date")["demand"].sum().reset_index().sort_values("date")
    return {
        "total_electricity_demand": float(df["demand"].sum()),
        "average_national_demand": float(df["demand"].mean()),
        "top_consuming_cities": city_total.head(5).index.tolist(),
        "lowest_consuming_cities": city_total.tail(5).index.tolist(),
        "demand_by_city": [{"city": k, "demand": float(v)} for k, v in city_total.items()],
        "national_trend": [
            {"date": row["date"].strftime("%Y-%m-%d"), "demand": float(row["demand"])}
            for _, row in demand_trend.iterrows()
        ],
    }


def _mape(y_true: np.ndarray, y_pred: np.ndarray) -> float:
    denom = np.where(np.abs(y_true) < 1e-9, 1.0, np.abs(y_true))
    return float(np.mean(np.abs((y_true - y_pred) / denom)) * 100)


def train_forecast_model(df: pd.DataFrame) -> Tuple[Any, Dict[str, float]]:
    model_df = df.dropna(subset=ALL_FEATURES + ["demand"]).copy()
    if len(model_df) < 10:
        raise ValueError("Not enough rows for training. Add more city-date records.")

    X = model_df[ALL_FEATURES]
    y = model_df["demand"].values

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42
    )

    preprocessor = ColumnTransformer(
        transformers=[
            (
                "num",
                Pipeline(steps=[("imputer", SimpleImputer(strategy="median"))]),
                NUMERIC_FEATURES,
            ),
            (
                "cat",
                OneHotEncoder(handle_unknown="ignore"),
                CATEGORICAL_FEATURES,
            ),
        ]
    )

    candidates = {
        "RandomForest": RandomForestRegressor(
            n_estimators=450,
            random_state=42,
            min_samples_split=3,
            min_samples_leaf=1,
        ),
        "GradientBoosting": GradientBoostingRegressor(
            random_state=42,
            n_estimators=400,
            learning_rate=0.03,
            max_depth=3,
            subsample=0.9,
        ),
    }

    best_name = ""
    best_model = None
    best_preds = None
    best_mae = float("inf")

    for name, reg in candidates.items():
        base_pipe = Pipeline(steps=[("prep", preprocessor), ("model", reg)])
        # Log-target modeling handles heavily skewed demand ranges better.
        pipe = TransformedTargetRegressor(
            regressor=base_pipe,
            func=np.log1p,
            inverse_func=np.expm1,
            check_inverse=False,
        )
        pipe.fit(X_train, y_train)
        preds = np.maximum(0.0, pipe.predict(X_test))
        mae = mean_absolute_error(y_test, preds)
        if mae < best_mae:
            best_mae = float(mae)
            best_name = name
            best_model = pipe
            best_preds = preds

    rmse = float(np.sqrt(mean_squared_error(y_test, best_preds)))
    mae = float(mean_absolute_error(y_test, best_preds))
    mape = _mape(y_test, best_preds)
    r2 = float(r2_score(y_test, best_preds))

    metrics = {
        "selected_model": best_name,
        "rmse": rmse,
        "mae": mae,
        "mape": mape,
        "r2": r2,
        "train_rows": int(len(X_train)),
        "test_rows": int(len(X_test)),
    }
    return best_model, metrics


def forecast_next_7_days(model: Any, df: pd.DataFrame, mae: float) -> pd.DataFrame:
    rows = []
    for city, city_df in df.groupby("city"):
        city_df = city_df.sort_values("date").copy()
        latest = city_df.iloc[-1].copy()

        recent_demands = list(city_df["demand"].tail(7).astype(float).values)
        prev_demand = float(latest["demand"])
        temp_base = float(city_df["temperature"].tail(7).mean())
        humidity_base = float(city_df["humidity"].tail(7).mean())
        city_mean = float(city_df["demand"].mean())
        city_std_all = float(city_df["demand"].std()) if len(city_df) > 1 else 0.0
        trend_index = int(city_df["trend_index"].max())
        start_date = pd.to_datetime(latest["date"])

        for day in range(1, 8):
            future_date = start_date + pd.Timedelta(days=day)
            day_of_week = int(future_date.dayofweek)
            month = int(future_date.month)
            year = int(future_date.year)

            temp = temp_base + np.sin(day / 3.0) * 1.2
            humidity = humidity_base + np.cos(day / 4.0) * 1.5
            rolling_avg = float(np.mean(recent_demands[-7:]))
            demand_last_7 = rolling_avg
            demand_std_7 = float(np.std(recent_demands[-7:])) if len(recent_demands) > 1 else 0.0

            trend_index += 1
            feat = pd.DataFrame(
                [
                    {
                        "city": city,
                        "temperature": temp,
                        "humidity": humidity,
                        "day_of_week": day_of_week,
                        "month": month,
                        "year": year,
                        "is_weekend": int(day_of_week >= 5),
                        "previous_demand": prev_demand,
                        "demand_last_7_days": demand_last_7,
                        "rolling_average_demand": rolling_avg,
                        "demand_std_7": demand_std_7,
                        "trend_index": trend_index,
                        "month_sin": np.sin(2 * np.pi * month / 12),
                        "month_cos": np.cos(2 * np.pi * month / 12),
                        "day_sin": np.sin(2 * np.pi * day_of_week / 7),
                        "day_cos": np.cos(2 * np.pi * day_of_week / 7),
                        "city_mean_demand": city_mean,
                    }
                ]
            )

            pred = max(0.0, float(model.predict(feat)[0]))
            uncertainty = max(mae * 0.75, demand_std_7 * 1.28, city_std_all * 0.2)

            rows.append(
                {
                    "city": city,
                    "date": future_date.strftime("%Y-%m-%d"),
                    "predicted_demand": pred,
                    "lower_bound": max(0.0, pred - uncertainty),
                    "upper_bound": pred + uncertainty,
                }
            )

            recent_demands.append(pred)
            prev_demand = pred

    return pd.DataFrame(rows)


def build_artifacts(dataset_path: str | Path) -> ForecastArtifacts:
    processed, cleaning_summary = load_and_process_data(dataset_path)
    city_analytics = compute_city_analytics(processed)
    overview = compute_overview(processed)
    model, metrics = train_forecast_model(processed)
    forecast_df = forecast_next_7_days(model, processed, metrics["mae"])

    return ForecastArtifacts(
        model=model,
        processed_df=processed,
        city_analytics=city_analytics,
        forecast_df=forecast_df,
        metrics=metrics,
        overview=overview,
        cleaning_summary=cleaning_summary,
    )


def save_model_artifact(
    model: Any,
    metrics: Dict[str, float],
    output_path: str | Path,
) -> Path:
    output = Path(output_path)
    output.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(
        {
            "model": model,
            "metrics": metrics,
            "feature_columns": ALL_FEATURES,
            "numeric_features": NUMERIC_FEATURES,
            "categorical_features": CATEGORICAL_FEATURES,
        },
        output,
    )
    return output


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1]
    dataset = root / "dataset" / "electricity_city_demand.csv"
    artifacts = build_artifacts(dataset)
    model_path = save_model_artifact(artifacts.model, artifacts.metrics, root / "model" / "model.pkl")
    print("Model training complete.")
    print(f"Saved model: {model_path}")
    print(f"Rows processed: {len(artifacts.processed_df)}")
    print(f"Cities: {len(artifacts.city_analytics)}")
    print(f"Selected Model: {artifacts.metrics['selected_model']}")
    print(f"RMSE: {artifacts.metrics['rmse']:.3f}")
    print(f"MAE: {artifacts.metrics['mae']:.3f}")
    print(f"MAPE: {artifacts.metrics['mape']:.2f}%")
