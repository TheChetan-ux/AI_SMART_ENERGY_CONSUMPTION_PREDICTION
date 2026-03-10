import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { CityData } from '../services/api';

interface CityDemandChartProps {
  allCitiesData: CityData[];
  selectedCity: string | null;
  onSelectCity: (city: string) => void;
}

export default function CityDemandChart({ allCitiesData, selectedCity, onSelectCity }: CityDemandChartProps) {
  const data = allCitiesData.map(city => ({
    name: city.city,
    demand: Math.round(city.current_demand / 1000)
  })).sort((a, b) => b.demand - a.demand);

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 h-[400px] flex flex-col">
      <h3 className="text-zinc-100 font-medium mb-4">Current Demand by City (MW)</h3>
      <div className="flex-1 min-h-0">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 5, right: 20, left: -20, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
            <XAxis 
              dataKey="name" 
              stroke="#a1a1aa" 
              fontSize={12} 
              tickLine={false} 
              axisLine={false} 
            />
            <YAxis 
              stroke="#a1a1aa" 
              fontSize={12} 
              tickLine={false} 
              axisLine={false} 
              tickFormatter={(value) => `${value}`}
            />
            <Tooltip 
              cursor={{ fill: '#27272a' }}
              contentStyle={{ backgroundColor: '#18181b', borderColor: '#27272a', color: '#f4f4f5' }}
              itemStyle={{ color: '#10b981' }}
            />
            <Bar 
              dataKey="demand" 
              radius={[4, 4, 0, 0]}
              onClick={(data) => onSelectCity(data.name)}
              className="cursor-pointer"
            >
              {data.map((entry, index) => (
                <Cell 
                  key={`cell-${index}`} 
                  fill={entry.name === selectedCity ? '#10b981' : '#3f3f46'} 
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
