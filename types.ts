export type DeliveryStatus = 'Pendente' | 'Entregue' | 'Falha na Entrega';

export interface Stop {
  address: string;
  lat: number;
  lng: number;
  status: DeliveryStatus;
  notes?: string;
  photos?: string[]; // Array of base64 encoded image strings
}

// Re-defining parts of the Geolocation API for stricter typing
export interface GeolocationCoordinates {
    readonly latitude: number;
    readonly longitude: number;
    readonly altitude: number | null;
    readonly accuracy: number;
    readonly altitudeAccuracy: number | null;
    readonly heading: number | null;
    readonly speed: number | null;
}

export interface GeolocationPosition {
    readonly coords: GeolocationCoordinates;
    readonly timestamp: number;
}