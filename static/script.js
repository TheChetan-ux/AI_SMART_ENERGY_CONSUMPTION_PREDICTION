const api = {
  cities: "/cities",
  overview: "/overview",
  city: (name) => `/city/${encodeURIComponent(name)}`,
  forecast: "/forecast"
};

const state = {
  charts: {},
  activeCity: null,
  forecastByCity: {},
  selectedForecastDay: 0,
  selectedSortBy: "predicted_demand"
};

function fmt(value) {
  return Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });
}

async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Request failed: ${url}`);
  return res.json();
}

function destroyChart(key) {
  if (state.charts[key]) state.charts[key].destroy();
}

function renderOverviewCards(data) {
  document.getElementById("totalDemand").textContent = fmt(data.total_electricity_demand);
  document.getElementById("avgDemand").textContent = fmt(data.average_national_demand);
  document.getElementById("metrics").textContent =
    `${data.model_metrics.selected_model} | RMSE ${fmt(data.model_metrics.rmse)} | MAE ${fmt(data.model_metrics.mae)} | MAPE ${fmt(data.model_metrics.mape)}%`;
  document.getElementById("cleaningInfo").textContent =
    `${data.data_cleaning.cleaned_rows}/${data.data_cleaning.initial_rows} rows | single-point cities: ${data.data_cleaning.single_record_cities}`;

  const top = document.getElementById("topCities");
  const low = document.getElementById("lowCities");
  top.innerHTML = data.top_consuming_cities.map((c) => `<li>${c}</li>`).join("");
  low.innerHTML = data.lowest_consuming_cities.map((c) => `<li>${c}</li>`).join("");
}

function renderOverviewCharts(data) {
  const cityLabels = data.demand_by_city.map((d) => d.city);
  const cityValues = data.demand_by_city.map((d) => d.demand);

  destroyChart("cityDemand");
  state.charts.cityDemand = ChartBuilder.buildBarChart(
    document.getElementById("cityDemandChart"),
    cityLabels,
    cityValues,
    "Demand by City"
  );

  const trendLabels = data.national_trend.map((d) => d.date);
  const trendValues = data.national_trend.map((d) => d.demand);

  destroyChart("nationalTrend");
  state.charts.nationalTrend = ChartBuilder.buildLineChart(
    document.getElementById("nationalTrendChart"),
    trendLabels,
    trendValues,
    "National Demand Trend",
    "#31d0aa"
  );

  destroyChart("interactiveCity");
  state.charts.interactiveCity = ChartBuilder.buildBarChart(
    document.getElementById("interactiveCityChart"),
    cityLabels,
    cityValues,
    "Click City",
    "#4fd8b0",
    (_, elements) => {
      if (!elements?.length) return;
      const idx = elements[0].index;
      const cityName = cityLabels[idx];
      loadCity(cityName);
    }
  );
}

function renderForecastPanel(forecastByCity) {
  const dayIndex = Number(state.selectedForecastDay || 0);
  const sortBy = state.selectedSortBy || "predicted_demand";
  const rows = Object.entries(forecastByCity)
    .map(([city, values]) => {
      const row = values[dayIndex] || values[0];
      return {
        city,
        date: row?.date,
        predicted_demand: row?.predicted_demand ?? 0,
        lower_bound: row?.lower_bound ?? 0,
        upper_bound: row?.upper_bound ?? 0
      };
    })
    .sort((a, b) => {
      if (sortBy === "city") return a.city.localeCompare(b.city);
      return (b[sortBy] || 0) - (a[sortBy] || 0);
    });

  const panel = document.getElementById("forecastPanel");
  panel.innerHTML = rows.slice(0, 12)
    .map((r) => {
      return `<div class="forecast-city"><h4>${r.city}</h4><div>${r.date}</div><div>Forecast: ${fmt(r.predicted_demand)}</div><div>Range: ${fmt(r.lower_bound)} - ${fmt(r.upper_bound)}</div></div>`;
    })
    .join("");

  const tbody = document.getElementById("forecastTableBody");
  tbody.innerHTML = rows
    .map((r) => `<tr><td>${r.city}</td><td>${r.date}</td><td>${fmt(r.predicted_demand)}</td><td>${fmt(r.lower_bound)}</td><td>${fmt(r.upper_bound)}</td></tr>`)
    .join("");

  const citySeries = Object.values(forecastByCity);
  const labels = citySeries[0]?.map((r) => r.date) || [];
  const aggPred = labels.map((_, idx) => citySeries.reduce((s, c) => s + (c[idx]?.predicted_demand || 0), 0));
  const aggLower = labels.map((_, idx) => citySeries.reduce((s, c) => s + (c[idx]?.lower_bound || 0), 0));
  const aggUpper = labels.map((_, idx) => citySeries.reduce((s, c) => s + (c[idx]?.upper_bound || 0), 0));

  destroyChart("allForecast");
  state.charts.allForecast = new Chart(document.getElementById("allForecastChart"), {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label: "Nationwide Forecast",
          data: aggPred,
          borderColor: "#50a4ff",
          backgroundColor: "rgba(80,164,255,0.18)",
          pointRadius: 2,
          tension: 0.25
        },
        {
          label: "Upper Bound",
          data: aggUpper,
          borderColor: "rgba(80,164,255,0.1)",
          pointRadius: 0,
          fill: false
        },
        {
          label: "Lower Bound",
          data: aggLower,
          borderColor: "rgba(80,164,255,0.1)",
          backgroundColor: "rgba(80,164,255,0.12)",
          pointRadius: 0,
          fill: "-1"
        }
      ]
    },
    options: {
      plugins: { legend: { labels: { color: "#e6f5fb" }, position: "bottom" } },
      scales: {
        x: { ticks: { color: "#c4dce6" }, grid: { color: "rgba(255,255,255,0.08)" } },
        y: { ticks: { color: "#c4dce6" }, grid: { color: "rgba(255,255,255,0.08)" } }
      }
    }
  });
}

async function loadCity(city) {
  const data = await getJson(api.city(city));
  state.activeCity = city;

  document.getElementById("cityTitle").textContent = `City Detail - ${city}`;
  document.getElementById("cityAvg").textContent = fmt(data.average_demand);
  document.getElementById("cityPeak").textContent = data.peak_date;
  document.getElementById("cityLow").textContent = data.low_date;
  document.getElementById("cityPred").textContent = fmt(data.future_forecast?.[0]?.predicted_demand || 0);

  const historyLabels = data.demand_history.map((d) => d.date);
  const historyValues = data.demand_history.map((d) => d.demand);

  destroyChart("cityHistory");
  state.charts.cityHistory = ChartBuilder.buildLineChart(
    document.getElementById("cityHistoryChart"),
    historyLabels,
    historyValues,
    `${city} Historical Demand`,
    "#50a4ff"
  );

  const scatterPoints = data.demand_history.map((d) => ({ x: d.temperature, y: d.demand }));
  destroyChart("tempDemand");
  state.charts.tempDemand = ChartBuilder.buildScatterChart(
    document.getElementById("tempVsDemandChart"),
    scatterPoints,
    "Temperature vs Demand"
  );

  const forecastLabels = data.future_forecast.map((d) => d.date);
  const forecastValues = data.future_forecast.map((d) => d.predicted_demand);
  const lower = data.future_forecast.map((d) => d.lower_bound);
  const upper = data.future_forecast.map((d) => d.upper_bound);

  destroyChart("cityForecast");
  state.charts.cityForecast = new Chart(document.getElementById("cityForecastChart"), {
    type: "line",
    data: {
      labels: forecastLabels,
      datasets: [
        {
          label: `${city} Forecast`,
          data: forecastValues,
          borderColor: "#31d0aa",
          pointRadius: 2,
          tension: 0.25
        },
        {
          label: "Upper Bound",
          data: upper,
          borderColor: "rgba(49,208,170,0.1)",
          pointRadius: 0,
          fill: false
        },
        {
          label: "Lower Bound",
          data: lower,
          borderColor: "rgba(49,208,170,0.1)",
          backgroundColor: "rgba(49,208,170,0.16)",
          pointRadius: 0,
          fill: "-1"
        }
      ]
    },
    options: {
      plugins: { legend: { labels: { color: "#e6f5fb" } } },
      scales: {
        x: { ticks: { color: "#c4dce6" }, grid: { color: "rgba(255,255,255,0.08)" } },
        y: { ticks: { color: "#c4dce6" }, grid: { color: "rgba(255,255,255,0.08)" } }
      }
    }
  });
}

async function init() {
  const [cities, overview, forecast] = await Promise.all([
    getJson(api.cities),
    getJson(api.overview),
    getJson(api.forecast)
  ]);

  state.forecastByCity = forecast;
  renderOverviewCards(overview);
  renderOverviewCharts(overview);
  renderForecastPanel(forecast);

  const daySelect = document.getElementById("forecastDaySelect");
  const sortSelect = document.getElementById("forecastSortSelect");
  daySelect.addEventListener("change", (e) => {
    state.selectedForecastDay = Number(e.target.value || 0);
    renderForecastPanel(state.forecastByCity);
  });
  sortSelect.addEventListener("change", (e) => {
    state.selectedSortBy = e.target.value || "predicted_demand";
    renderForecastPanel(state.forecastByCity);
  });

  if (cities.length) {
    await loadCity(cities[0]);
  }
}

init().catch((err) => {
  console.error(err);
  alert("Failed to load dashboard data. Check backend logs.");
});
