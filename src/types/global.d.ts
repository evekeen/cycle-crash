import { SimulationState } from '../types';
import { RouteManagerService } from '../services/RouteManagerService';

declare global {
    interface Window {
        simulation: SimulationState;
        routeManager: RouteManagerService;
    }
}

export {};