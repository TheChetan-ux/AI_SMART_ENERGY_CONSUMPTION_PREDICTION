export interface CityData {
  city: string;
  lat: number;
  lng: number;
  current_demand: number;
  average_demand: number;
  peak_time: string;
  low_time: string;
  history: { time: string; demand: number }[];
  temperature: { time: string; temp: number; demand: number }[];
  seasonal_insight: {
    summary: string;
    winter_demand: number;
    summer_demand: number;
    monsoon_demand: number;
    summer_vs_winter_change: number;
    monsoon_vs_summer_change: number;
  };
  forecast_14_days: { date: string; day: string; demand: number }[];
}

export interface GridConnection {
  from: string;
  to: string;
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000').replace(/\/$/, '');

async function requestJson<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`API request failed: ${response.status} ${response.statusText}`);
  }

  return response.json() as Promise<T>;
}

export const getCities = async (): Promise<string[]> => {
  return requestJson<string[]>('/cities');
};

export const getCityData = async (city: string): Promise<CityData | null> => {
  try {
    return await requestJson<CityData>(`/city/${encodeURIComponent(city)}`);
  } catch (error) {
    console.error(`Failed to load city data for ${city}`, error);
    return null;
  }
};

export const getGrid = async (): Promise<GridConnection[]> => {
  const payload = await requestJson<{ connections: GridConnection[] }>('/grid');
  return payload.connections;
};

export const getCityLocations = async (): Promise<Record<string, [number, number]>> => {
  return requestJson<Record<string, [number, number]>>('/city-locations');
};

export const getAllCitiesData = async (): Promise<CityData[]> => {
  const cities = await getCities();
  const cityData = await Promise.all(cities.map((city) => getCityData(city)));
  return cityData.filter((entry): entry is CityData => entry !== null);
};
