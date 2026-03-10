const chartDefaults = {
  plugins: {
    legend: {
      labels: { color: "#e6f5fb" }
    }
  },
  scales: {
    x: { ticks: { color: "#c4dce6" }, grid: { color: "rgba(255,255,255,0.08)" } },
    y: { ticks: { color: "#c4dce6" }, grid: { color: "rgba(255,255,255,0.08)" } }
  }
};

function buildLineChart(ctx, labels, values, label, color = "#31d0aa") {
  return new Chart(ctx, {
    type: "line",
    data: {
      labels,
      datasets: [{
        label,
        data: values,
        borderColor: color,
        pointRadius: 2,
        pointBackgroundColor: color,
        fill: false,
        tension: 0.25
      }]
    },
    options: chartDefaults
  });
}

function buildBarChart(ctx, labels, values, label, color = "#50a4ff", onClick = null) {
  return new Chart(ctx, {
    type: "bar",
    data: {
      labels,
      datasets: [{ label, data: values, backgroundColor: color }]
    },
    options: {
      ...chartDefaults,
      onClick
    }
  });
}

function buildScatterChart(ctx, points, label) {
  return new Chart(ctx, {
    type: "scatter",
    data: {
      datasets: [{
        label,
        data: points,
        pointRadius: 4,
        backgroundColor: "#ffd166"
      }]
    },
    options: chartDefaults
  });
}

window.ChartBuilder = {
  buildLineChart,
  buildBarChart,
  buildScatterChart
};
