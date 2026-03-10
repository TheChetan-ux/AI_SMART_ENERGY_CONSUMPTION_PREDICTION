import React from 'react';
import { Zap, Activity, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { CityData } from '../services/api';

interface OverviewCardsProps {
  allCitiesData: CityData[];
}

export default function OverviewCards({ allCitiesData }: OverviewCardsProps) {
  const totalDemand = allCitiesData.reduce((acc, city) => acc + city.current_demand, 0);
  const highestDemandCity = allCitiesData.reduce((prev, current) => (prev.current_demand > current.current_demand) ? prev : current, allCitiesData[0]);
  const lowestDemandCity = allCitiesData.reduce((prev, current) => (prev.current_demand < current.current_demand) ? prev : current, allCitiesData[0]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-zinc-400 text-sm font-medium">Total Demand</span>
          <div className="p-2 bg-emerald-500/10 rounded-lg text-emerald-400">
            <Zap className="w-4 h-4" />
          </div>
        </div>
        <div className="text-2xl font-bold text-zinc-100">
          {(totalDemand / 1000).toFixed(1)} <span className="text-sm font-normal text-zinc-500">MW</span>
        </div>
      </div>

      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-zinc-400 text-sm font-medium">Monitored Cities</span>
          <div className="p-2 bg-blue-500/10 rounded-lg text-blue-400">
            <Activity className="w-4 h-4" />
          </div>
        </div>
        <div className="text-2xl font-bold text-zinc-100">
          {allCitiesData.length}
        </div>
      </div>

      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-zinc-400 text-sm font-medium">Highest Demand</span>
          <div className="p-2 bg-rose-500/10 rounded-lg text-rose-400">
            <ArrowUpRight className="w-4 h-4" />
          </div>
        </div>
        <div className="text-2xl font-bold text-zinc-100">
          {highestDemandCity?.city || '-'}
        </div>
        <div className="text-sm text-zinc-500 mt-1">
          {highestDemandCity ? `${(highestDemandCity.current_demand / 1000).toFixed(1)} MW` : ''}
        </div>
      </div>

      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-zinc-400 text-sm font-medium">Lowest Demand</span>
          <div className="p-2 bg-emerald-500/10 rounded-lg text-emerald-400">
            <ArrowDownRight className="w-4 h-4" />
          </div>
        </div>
        <div className="text-2xl font-bold text-zinc-100">
          {lowestDemandCity?.city || '-'}
        </div>
        <div className="text-sm text-zinc-500 mt-1">
          {lowestDemandCity ? `${(lowestDemandCity.current_demand / 1000).toFixed(1)} MW` : ''}
        </div>
      </div>
    </div>
  );
}
