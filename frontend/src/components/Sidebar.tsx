import React from 'react';
import { Search, MapPin } from 'lucide-react';

interface SidebarProps {
  cities: string[];
  selectedCity: string | null;
  onSelectCity: (city: string) => void;
}

export default function Sidebar({ cities, selectedCity, onSelectCity }: SidebarProps) {
  const [searchTerm, setSearchTerm] = React.useState('');

  const filteredCities = cities.filter(city => city.toLowerCase().includes(searchTerm.toLowerCase()));

  return (
    <aside className="w-64 bg-zinc-900 border-r border-zinc-800 h-screen flex flex-col">
      <div className="p-4 border-b border-zinc-800">
        <h1 className="text-xl font-bold text-emerald-400 flex items-center gap-2">
          <MapPin className="w-5 h-5" />
          SmartGrid India
        </h1>
      </div>
      
      <div className="p-4">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input 
            type="text" 
            placeholder="Search city..." 
            className="w-full bg-zinc-800 text-zinc-100 rounded-lg pl-9 pr-4 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        <div className="space-y-1">
          {filteredCities.map(city => (
            <button
              key={city}
              onClick={() => onSelectCity(city)}
              className={`w-full text-left px-4 py-2 rounded-lg text-sm transition-colors ${
                selectedCity === city 
                  ? 'bg-emerald-500/10 text-emerald-400 font-medium' 
                  : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
              }`}
            >
              {city}
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}
