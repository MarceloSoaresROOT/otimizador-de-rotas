import React, { useEffect, useRef, useState } from 'react';
import { Stop, GeolocationPosition } from '../types';

// Leaflet is loaded from a CDN, so we declare it here to satisfy TypeScript
declare var L: any;

// FIX: Define the OSRM API base URL.
const OSRM_API_BASE = 'https://router.project-osrm.org';

interface MapComponentProps {
  route: Stop[];
  userLocation: GeolocationPosition | null;
}

const MapComponent: React.FC<MapComponentProps> = ({ route, userLocation }) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null); // Using `any` for the Leaflet map instance
  const routeLayerRef = useRef<any>(null); // To hold route polylines and markers
  const userMarkerRef = useRef<any>(null);
  const [isMapLoading, setIsMapLoading] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  // Initialize map
  useEffect(() => {
    if (mapContainerRef.current && !mapRef.current) {
      mapRef.current = L.map(mapContainerRef.current, {
        zoomControl: false,
      }).setView([-14.235, -51.9253], 4); // Default view on Brazil

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      }).addTo(mapRef.current);

      L.control.zoom({ position: 'bottomright' }).addTo(mapRef.current);
    }
    
    // Cleanup on unmount
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // Update user location marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !userLocation) return;

    const userLatLng = L.latLng(userLocation.coords.latitude, userLocation.coords.longitude);
    const userIconHtml = `<div style="background-color: #3b82f6; width: 16px; height: 16px; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 5px rgba(0,0,0,0.5);"></div>`;
    const userIcon = L.divIcon({
        className: 'user-location-marker',
        html: userIconHtml,
        iconSize: [22, 22],
        iconAnchor: [11, 11]
    });

    if (userMarkerRef.current) {
        userMarkerRef.current.setLatLng(userLatLng);
    } else {
        userMarkerRef.current = L.marker(userLatLng, { icon: userIcon }).addTo(map)
            .bindTooltip("Sua localização", { permanent: false, direction: 'top' });
    }
    
    // Pan to user location only if there is no route to display
    if (!route || route.length === 0) {
        map.setView(userLatLng, 13);
    }
  }, [userLocation, route]); 

  // Draw or clear the route
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    
    // Always clear the previous route layer first
    if (routeLayerRef.current) {
        map.removeLayer(routeLayerRef.current);
        routeLayerRef.current = null;
    }

    if (!route || route.length < 2) {
      return; // No route to draw
    }

    setIsMapLoading(true);
    setMapError(null);
    routeLayerRef.current = L.featureGroup().addTo(map);

    const validStops = route.filter(stop => typeof stop.lat === 'number' && typeof stop.lng === 'number');
    
    if (validStops.length < 2) {
        setIsMapLoading(false);
        return;
    }

    const stopMarkers = validStops.map((stop, index) => {
        const markerIcon = L.divIcon({
            className: 'custom-div-icon',
            html: `<div style="background-color: #164e63; color: white; border-radius: 50%; width: 2rem; height: 2rem; display: flex; align-items: center; justify-content: center; font-weight: bold; border: 2px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3);">${index + 1}</div>`,
            iconSize: [32, 32],
            iconAnchor: [16, 16]
        });
        return L.marker([stop.lat, stop.lng], { icon: markerIcon })
                 .bindPopup(`<b>Parada ${index + 1}:</b><br>${stop.address}`);
    });
    
    stopMarkers.forEach(marker => routeLayerRef.current.addLayer(marker));

    const coordinates = validStops.map(stop => `${stop.lng},${stop.lat}`).join(';');
    
    fetch(`${OSRM_API_BASE}/route/v1/driving/${coordinates}?overview=full&geometries=geojson`)
      .then(response => {
          if (!response.ok) throw new Error(`A resposta da rede OSRM não foi bem-sucedida (status: ${response.status})`);
          return response.json();
      })
      .then(data => {
        if (data.code === 'Ok' && data.routes && data.routes.length > 0) {
          const routeGeometry = data.routes[0].geometry;
          L.geoJSON(routeGeometry, {
            style: {
              color: '#0891b2', // A nice cyan color
              weight: 5,
              opacity: 0.8
            }
          }).addTo(routeLayerRef.current);
        } else {
          throw new Error(data.message || "O OSRM não conseguiu encontrar uma rota. Verifique se os endereços são válidos e acessíveis por estrada.");
        }
        
        const bounds = routeLayerRef.current.getBounds();
        if (bounds.isValid()) {
            map.invalidateSize(); // Ensure map size is correct before fitting bounds
            map.fitBounds(bounds, { padding: [50, 50] });
        }
      })
      .catch(err => {
          console.error("Erro ao buscar rota do OSRM:", err);
          const userMessage = "Não foi possível obter a rota detalhada das ruas. Isso pode acontecer se os endereços não forem acessíveis por estrada ou por uma falha temporária no serviço de roteamento. Mostrando rota com linhas retas como alternativa.";
          setMapError(userMessage);
          // Draw straight lines as a fallback
          const latLngs = validStops.map(stop => [stop.lat, stop.lng]);
          L.polyline(latLngs, { color: '#ef4444', dashArray: '5, 5', weight: 3 }).addTo(routeLayerRef.current);
          const bounds = L.latLngBounds(latLngs);
          if (bounds.isValid()){
            map.invalidateSize();
            map.fitBounds(bounds, { padding: [50, 50] });
          }
      })
      .finally(() => {
          setIsMapLoading(false);
      });

  }, [route]); // Reruns only when the route changes

  return (
    <div className="relative w-full h-[60vh] lg:h-[calc(100vh-12rem)] rounded-lg overflow-hidden border-2 border-gray-700">
        {isMapLoading && 
            <div className="absolute inset-0 bg-gray-800/80 flex flex-col items-center justify-center z-[1000]" >
                <div className="w-12 h-12 border-4 border-cyan-400 border-t-transparent border-solid rounded-full animate-spin"></div>
                <p className="mt-4 text-lg text-gray-300">Desenhando rota no mapa...</p>
            </div>
        }
        {mapError && (
             <div className="absolute top-2 left-2 right-2 bg-red-900/80 border border-red-500 text-red-300 px-4 py-2 rounded-lg z-[1000]" role="alert">
                <p><span className="font-bold">Erro no Mapa:</span> {mapError}</p>
            </div>
        )}
        <div ref={mapContainerRef} className="w-full h-full" style={{ zIndex: 0 }} />
    </div>
  );
};

export default MapComponent;