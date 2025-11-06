import { Stop, DeliveryStatus } from '../types';

// OSRM (Open Source Routing Machine) API endpoint
const OSRM_API_BASE = 'https://router.project-osrm.org';
// Nominatim Geocoding API endpoint
const NOMINATIM_API_BASE = 'https://nominatim.openstreetmap.org/search';

// Type for Nominatim API response
interface NominatimResult {
  lat: string;
  lon: string;
  display_name: string;
}

// Type for OSRM Trip API response
interface OSRMWaypoint {
    hint: string;
    distance: number;
    name: string;
    location: [number, number]; // [longitude, latitude]
    waypoint_index: number;
}

interface OSRMTripResponse {
    code: string;
    waypoints: OSRMWaypoint[];
    trips: {
        geometry: any;
        legs: any[];
        distance: number;
        duration: number;
        weight_name: string;
        weight: number;
    }[];
}


// Geocodes a single address using Nominatim
const geocodeAddress = async (address: string): Promise<{ lat: number; lng: number }> => {
  const url = `${NOMINATIM_API_BASE}?q=${encodeURIComponent(address)}&format=json&limit=1&countrycodes=br`; // Prioritize Brazil
  try {
    // Adding a small delay to avoid hitting rate limits if many addresses are geocoded at once
    await new Promise(resolve => setTimeout(resolve, 1000)); // 1 second delay
    
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'RouteOptimizer/1.0 (https://example.com)' 
      }
    });
    if (!response.ok) {
      throw new Error(`Geocoding failed for "${address}" with status: ${response.status}`);
    }
    const data: NominatimResult[] = await response.json();
    if (data.length === 0) {
      throw new Error(`Endereço não encontrado: ${address}`);
    }
    return {
      lat: parseFloat(data[0].lat),
      lng: parseFloat(data[0].lon)
    };
  } catch (error) {
    console.error(`Error geocoding address "${address}":`, error);
    throw new Error(`Não foi possível encontrar as coordenadas para o endereço: ${address}`);
  }
};

export const getOptimizedRoute = async (addresses: string[], startLocation: { lat: number; lng: number }): Promise<Stop[]> => {
    // 1. Create a list of all stops to be geocoded and included in the route.
    const initialStopsData: Omit<Stop, 'lat' | 'lng'>[] = [
        { address: 'Ponto de Partida', status: 'Pendente', notes: '', photos: [] },
        ...addresses.map(addr => ({ address: addr, status: 'Pendente' as DeliveryStatus, notes: '', photos: [] }))
    ];

    // 2. Geocode all destination addresses. The start point is already geocoded.
    const geocodedAddresses = await Promise.all(
        addresses.map(addr => geocodeAddress(addr))
    );

    // 3. Combine start location with geocoded addresses for the OSRM request.
    const allCoordinates = [startLocation, ...geocodedAddresses];

    // Format coordinates for OSRM API: {longitude},{latitude};{longitude},{latitude}...
    const coordsString = allCoordinates.map(c => `${c.lng},${c.lat}`).join(';');
    
    // 4. Get the optimized route from OSRM.
    const url = `${OSRM_API_BASE}/trip/v1/driving/${coordsString}?source=first&roundtrip=true&overview=false`;
    
    let tripData: OSRMTripResponse;
    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`OSRM API error: ${response.statusText}`);
        }
        tripData = await response.json();
        
        if (tripData.code !== 'Ok' || !tripData.waypoints) {
            throw new Error(`OSRM trip calculation failed: ${tripData.code}. Verifique se todos os endereços são válidos.`);
        }
    } catch (error) {
        console.error("Error fetching optimized route from OSRM:", error);
        throw new Error("Não foi possível calcular a rota otimizada. Verifique os endereços e tente novamente.");
    }
    
    // 5. Re-order the original stop data based on the OSRM response.
    // The waypoints array from OSRM is already in the optimal order.
    // waypoint.waypoint_index gives the original index from our request.
    const orderedStops: Stop[] = tripData.waypoints.map(waypoint => {
        const originalIndex = waypoint.waypoint_index;
        // The last waypoint in a roundtrip is the start point again, we can skip it.
        if (originalIndex === 0 && waypoint.waypoint_index === tripData.waypoints.length - 1) {
            return null;
        }
        const stopData = initialStopsData[originalIndex];
        const stopCoords = allCoordinates[originalIndex];
        
        return {
            ...stopData,
            lat: stopCoords.lat,
            lng: stopCoords.lng,
        };
    }).filter((stop): stop is Stop => stop !== null); // Filter out null values
    
    // The last stop should be explicitly marked as the arrival point
    if (orderedStops.length > 0) {
        const lastStop = orderedStops[orderedStops.length - 1];
        if(lastStop.address === 'Ponto de Partida'){
            lastStop.address = "Ponto de Chegada";
        }
    }


    return orderedStops;
};
