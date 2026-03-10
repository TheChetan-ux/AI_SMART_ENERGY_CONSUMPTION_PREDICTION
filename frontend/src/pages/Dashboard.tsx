import React, { useState, useEffect } from 'react';
import Sidebar from '../components/Sidebar';
import Navbar from '../components/Navbar';
import OverviewCards from '../components/OverviewCards';
import IndiaGridMap from '../components/IndiaGridMap';
import CityDemandChart from '../components/CityDemandChart';
import CityDetails from '../components/CityDetails';
import ForecastChart from '../components/ForecastChart';
import { getCities, getCityData, getAllCitiesData, getGrid, GridConnection, CityData } from '../services/api';

export default function Dashboard() {
  const [cities, setCities] = useState<string[]>([]);
  const [allCitiesData, setAllCitiesData] = useState<CityData[]>([]);
  const [gridConnections, setGridConnections] = useState<GridConnection[]>([]);
  const [selectedCity, setSelectedCity] = useState<string | null>(null);
  const [cityData, setCityData] = useState<CityData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchInitialData = async () => {
      setLoading(true);
      const [citiesList, allData, gridData] = await Promise.all([
        getCities(),
        getAllCitiesData(),
        getGrid(),
      ]);
      setCities(citiesList);
      setAllCitiesData(allData);
      setGridConnections(gridData);
      if (citiesList.length > 0) {
        setSelectedCity(citiesList[0]);
      }
      setLoading(false);
    };
    fetchInitialData();
  }, []);

  useEffect(() => {
    if (selectedCity) {
      const fetchCity = async () => {
        const data = await getCityData(selectedCity);
        setCityData(data);
      };
      fetchCity();
    }
  }, [selectedCity]);

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center text-emerald-400">
        <div className="animate-pulse flex flex-col items-center">
          <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mb-4"></div>
          <div>Loading Smart Grid Data...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-black text-zinc-100 overflow-hidden font-sans">
      <Sidebar 
        cities={cities} 
        selectedCity={selectedCity} 
        onSelectCity={setSelectedCity} 
      />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        <Navbar />
        
        <main className="flex-1 overflow-y-auto p-6">
          <div className="max-w-7xl mx-auto space-y-6">
            <OverviewCards allCitiesData={allCitiesData} />
            
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <IndiaGridMap 
                    allCitiesData={allCitiesData} 
                    connections={gridConnections}
                    selectedCity={selectedCity}
                    onSelectCity={setSelectedCity}
                  />
                  <CityDemandChart 
                    allCitiesData={allCitiesData}
                    selectedCity={selectedCity}
                    onSelectCity={setSelectedCity}
                  />
                </div>
                <ForecastChart cityData={cityData} />
              </div>
              
              <div className="lg:col-span-1">
                <CityDetails cityData={cityData} />
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
