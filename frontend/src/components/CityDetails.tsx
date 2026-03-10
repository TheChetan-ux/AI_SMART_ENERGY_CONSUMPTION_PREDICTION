import React from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ComposedChart, Bar } from 'recharts';
import { CityData } from '../services/api';
import { Clock, Thermometer, Zap } from 'lucide-react';

interface CityDetailsProps {
  cityData: CityData | null;
}

export default function CityDetails({ cityData }: CityDetailsProps) {
  if (!cityData) {
    return (
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-8 flex items-center justify-center h-full text-zinc-500">
        Select a city to view analytics
      </div>
    );
  }

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 flex flex-col gap-6">
      <div>
        <h2 className="text-xl font-bold text-zinc-100 mb-4">{cityData.city} Analytics</h2>
        
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-zinc-800/50 rounded-lg p-3">
            <div className="text-zinc-400 text-xs mb-1 flex items-center gap-1"><Zap className="w-3 h-3"/> Avg Demand</div>
            <div className="text-lg font-semibold text-zinc-100">{(cityData.average_demand / 1000).toFixed(1)} MW</div>
          </div>
          <div className="bg-zinc-800/50 rounded-lg p-3">
            <div className="text-zinc-400 text-xs mb-1 flex items-center gap-1"><Clock className="w-3 h-3 text-rose-400"/> Peak Time</div>
            <div className="text-lg font-semibold text-zinc-100">{cityData.peak_time}</div>
          </div>
          <div className="bg-zinc-800/50 rounded-lg p-3">
            <div className="text-zinc-400 text-xs mb-1 flex items-center gap-1"><Clock className="w-3 h-3 text-emerald-400"/> Low Time</div>
            <div className="text-lg font-semibold text-zinc-100">{cityData.low_time}</div>
          </div>
        </div>
      </div>

      <div className="h-[250px] flex flex-col">
        <h3 className="text-zinc-400 text-sm font-medium mb-2">24h Demand History</h3>
        <div className="flex-1 min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={cityData.history} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
              <XAxis dataKey="time" stroke="#a1a1aa" fontSize={10} tickLine={false} axisLine={false} interval={3} />
              <YAxis stroke="#a1a1aa" fontSize={10} tickLine={false} axisLine={false} tickFormatter={(val) => `${Math.round(val/1000)}k`} />
              <Tooltip 
                contentStyle={{ backgroundColor: '#18181b', borderColor: '#27272a', color: '#f4f4f5' }}
                itemStyle={{ color: '#10b981' }}
                formatter={(value: number) => [`${Math.round(value/1000)} MW`, 'Demand']}
              />
              <Line type="monotone" dataKey="demand" stroke="#10b981" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="h-[250px] flex flex-col">
        <h3 className="text-zinc-400 text-sm font-medium mb-2 flex items-center gap-1"><Thermometer className="w-4 h-4"/> Temperature vs Demand</h3>
        <div className="flex-1 min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={cityData.temperature} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
              <XAxis dataKey="time" stroke="#a1a1aa" fontSize={10} tickLine={false} axisLine={false} interval={3} />
              <YAxis yAxisId="left" stroke="#a1a1aa" fontSize={10} tickLine={false} axisLine={false} tickFormatter={(val) => `${Math.round(val/1000)}k`} />
              <YAxis yAxisId="right" orientation="right" stroke="#f59e0b" fontSize={10} tickLine={false} axisLine={false} tickFormatter={(val) => `${val} deg`} />
              <Tooltip 
                contentStyle={{ backgroundColor: '#18181b', borderColor: '#27272a', color: '#f4f4f5' }}
              />
              <Bar yAxisId="left" dataKey="demand" fill="#3f3f46" radius={[2, 2, 0, 0]} name="Demand (MW)" />
              <Line yAxisId="right" type="monotone" dataKey="temp" stroke="#f59e0b" strokeWidth={2} dot={false} name="Temp (deg C)" />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-3">
        <div className="text-amber-300 text-xs uppercase tracking-[0.2em] mb-2">Seasonal Impact</div>
        <p className="text-sm text-zinc-200 leading-6">{cityData.seasonal_insight.summary}</p>
        <div className="grid grid-cols-3 gap-3 mt-3 text-xs">
          <div className="bg-zinc-950/40 rounded-md p-2">
            <div className="text-zinc-500">Winter</div>
            <div className="text-zinc-100 font-semibold">{(cityData.seasonal_insight.winter_demand / 1000).toFixed(1)} MW</div>
          </div>
          <div className="bg-zinc-950/40 rounded-md p-2">
            <div className="text-zinc-500">Summer</div>
            <div className="text-zinc-100 font-semibold">{(cityData.seasonal_insight.summer_demand / 1000).toFixed(1)} MW</div>
          </div>
          <div className="bg-zinc-950/40 rounded-md p-2">
            <div className="text-zinc-500">Monsoon</div>
            <div className="text-zinc-100 font-semibold">{(cityData.seasonal_insight.monsoon_demand / 1000).toFixed(1)} MW</div>
          </div>
        </div>
      </div>
    </div>
  );
}
