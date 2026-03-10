# AI Smart Energy Consumption Prediction

Smart City electricity demand forecasting dashboard built with Flask, React, Pandas, and a trained machine learning model.

## Features

- City-wise electricity demand analytics
- 14-day demand forecast per city
- Interactive India grid map with city nodes and grid connections
- Temperature vs demand analysis with seasonal impact summary
- Flask JSON APIs for React frontend integration

## Project Structure

```text
city-energy-dashboard/
|-- backend/        Flask API
|-- dataset/        Source electricity demand dataset
|-- frontend/       React + Vite dashboard
|-- model/          Training script and saved model artifact
|-- static/         Legacy static assets
|-- templates/      Legacy Flask template
```

## Backend APIs

- `GET /cities`
- `GET /city/<city>`
- `GET /grid`
- `GET /city-locations`
- `GET /forecast`

## Local Setup

### Backend

```powershell
cd city-energy-dashboard
..\venv\Scripts\python.exe model\train_model.py
..\venv\Scripts\python.exe backend\app.py
```

Backend runs on `http://localhost:5000`.

### Frontend

```powershell
cd city-energy-dashboard\frontend
npm install
npm run dev
```

Frontend runs on `http://localhost:3000`.

## Model

- Training pipeline: [model/train_model.py](model/train_model.py)
- Saved artifact: `model/model.pkl`
- Backend loads the trained model at startup and does not retrain during API requests.

## Tech Stack

- Python
- Flask
- Pandas
- scikit-learn
- React
- Vite
- Recharts
- React Leaflet
