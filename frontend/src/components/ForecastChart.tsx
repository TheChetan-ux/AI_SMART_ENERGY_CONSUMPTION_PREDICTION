import React from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { CityData } from '../services/api';

interface ForecastChartProps {
  cityData: CityData | null;
}

export default function ForecastChart({ cityData }: ForecastChartProps) {
  if (!cityData) {
    return (
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 h-[300px] flex items-center justify-center text-zinc-500">
        Select a city to view 14-day forecast
      </div>
    );
  }

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 h-[300px] flex flex-col">
      <h3 className="text-zinc-100 font-medium mb-4">14-Day Demand Forecast - {cityData.city}</h3>
      <div className="flex-1 min-h-0">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={cityData.forecast_14_days} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
            <defs>
              <linearGradient id="colorDemand" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
            <XAxis dataKey="day" stroke="#a1a1aa" fontSize={10} tickLine={false} axisLine={false} />
            <YAxis stroke="#a1a1aa" fontSize={10} tickLine={false} axisLine={false} tickFormatter={(val) => `${Math.round(val/1000)}k`} />
            <Tooltip 
              contentStyle={{ backgroundColor: '#18181b', borderColor: '#27272a', color: '#f4f4f5' }}
              itemStyle={{ color: '#3b82f6' }}
              formatter={(value: number) => [`${Math.round(value/1000)} MW`, 'Forecast']}
            />
            <Area type="monotone" dataKey="demand" stroke="#3b82f6" fillOpacity={1} fill="url(#colorDemand)" strokeWidth={2} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
