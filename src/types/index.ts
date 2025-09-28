import { LatLng } from 'leaflet';

export interface WeatherCondition {
  type: 'clear' | 'clouds' | 'rain' | 'snow';
  description: string;
}

export interface Route {
  id: string;
  coordinates: LatLng[];
  startPoint: LatLng;
  endPoint: LatLng;
  distance: number;
  duration: number;
  intersections: Intersection[];
}

export interface Intersection {
  id: string;
  location: LatLng;
  type: string;
  trafficDensity: number;
}

export interface Cyclist {
  id: string;
  position: LatLng;
  route: Route;
  progress: number;
  speed: number;
  startTime: number;
  status: 'waiting' | 'moving' | 'crashed' | 'completed';
}

export interface CrashPrediction {
  intersectionId: string;
  probability: number;
  factors: {
    weather: WeatherCondition['type'];
    timeOfDay: number;
    trafficDensity: number;
  };
}

export interface SimulationState {
  isRunning: boolean;
  isPaused: boolean;
  speed: number;
  currentTime: number;
  weather: WeatherCondition['type'];
  cyclistCount: number;
  cyclists: Cyclist[];
  routes: import('../models/Route').RouteModel[];
}

export interface Statistics {
  totalCyclists: number;
  crashes: number;
  survivors: number;
  crashRate: number;
  completedCyclists: number;
}

export interface CrashAnimation {
  id: string;
  position: LatLng;
  startTime: number;
  duration: number;
}

export interface MapBounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface RouteGenerationOptions {
  startBounds: MapBounds;
  endBounds: MapBounds;
  profile: 'cycling-regular' | 'cycling-road' | 'cycling-safe';
  avoidHighways: boolean;
}

export interface OpenRouteServiceResponse {
  features: Array<{
    geometry: {
      coordinates: number[][];
    };
    properties: {
      summary: {
        distance: number;
        duration: number;
      };
    };
  }>;
}

declare global {
  interface Window {
    simulation: SimulationState;
  }
}