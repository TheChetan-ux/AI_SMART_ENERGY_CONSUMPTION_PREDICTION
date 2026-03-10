import React, { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { CityData, GridConnection } from '../services/api';

// Fix for default marker icons in react-leaflet
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Custom marker icon
const customIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const selectedIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

interface IndiaGridMapProps {
  allCitiesData: CityData[];
  connections: GridConnection[];
  selectedCity: string | null;
  onSelectCity: (city: string) => void;
}

function MapUpdater({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, map.getZoom());
  }, [center, map]);
  return null;
}

export default function IndiaGridMap({ allCitiesData, connections, selectedCity, onSelectCity }: IndiaGridMapProps) {
  const center: [number, number] = [20.5937, 78.9629]; // Center of India

  const getCityCoords = (cityName: string): [number, number] | null => {
    const city = allCitiesData.find(c => c.city === cityName);
    return city ? [city.lat, city.lng] : null;
  };

  const selectedCityData = allCitiesData.find(c => c.city === selectedCity);
  const mapCenter: [number, number] = selectedCityData ? [selectedCityData.lat, selectedCityData.lng] : center;

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden h-[400px] relative z-0">
      <MapContainer center={center} zoom={4} style={{ height: '100%', width: '100%', background: '#18181b' }} zoomControl={false}>
        <TileLayer
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
        />
        <MapUpdater center={mapCenter} />
        
        {/* Draw transmission lines */}
        {connections.map((conn, idx) => {
          const start = getCityCoords(conn.from);
          const end = getCityCoords(conn.to);
          if (start && end) {
            return (
              <Polyline 
                key={idx} 
                positions={[start, end]} 
                color="#10b981" 
                weight={2} 
                opacity={0.5} 
                dashArray="5, 10"
              />
            );
          }
          return null;
        })}

        {/* Draw city markers */}
        {allCitiesData.map(city => (
          <Marker 
            key={city.city} 
            position={[city.lat, city.lng]}
            icon={selectedCity === city.city ? selectedIcon : customIcon}
            eventHandlers={{
              click: () => onSelectCity(city.city),
            }}
          >
            <Popup className="custom-popup">
              <div className="text-zinc-900 font-medium">
                <div className="font-bold text-base">{city.city}</div>
                <div className="text-sm">Demand: {(city.current_demand / 1000).toFixed(1)} MW</div>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
