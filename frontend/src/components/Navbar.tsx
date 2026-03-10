import React from 'react';
import { Bell, Settings, User } from 'lucide-react';

export default function Navbar() {
  return (
    <header className="h-16 bg-zinc-900 border-b border-zinc-800 flex items-center justify-between px-6">
      <div className="text-zinc-400 text-sm font-medium">
        Electricity Demand Forecasting Dashboard
      </div>
      <div className="flex items-center gap-4 text-zinc-400">
        <button className="hover:text-zinc-100 transition-colors"><Bell className="w-5 h-5" /></button>
        <button className="hover:text-zinc-100 transition-colors"><Settings className="w-5 h-5" /></button>
        <div className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-100 border border-zinc-700">
          <User className="w-4 h-4" />
        </div>
      </div>
    </header>
  );
}
