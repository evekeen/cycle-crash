import { SimulationState } from './types';
import { MapComponent } from './components/MapComponent';
import { RouteManagerService } from './services/RouteManagerService';
import { UIControls } from './components/UIControls';

console.log('🚴‍♂️ Cambridge Bicycle Crash Simulation Starting...');

const initialState: SimulationState = {
    isRunning: false,
    isPaused: false,
    speed: 2,
    currentTime: 6 * 60 * 60 * 1000,
    weather: 'sunny',
    cyclistCount: 50,
    cyclists: [],
    routes: []
};

window.simulation = initialState;

let mapComponent: MapComponent;
let routeManager: RouteManagerService;

document.addEventListener('DOMContentLoaded', () => {
    console.log('✅ DOM loaded, initializing application...');

    try {
        mapComponent = new MapComponent('map');
        const map = mapComponent.initialize();

        if (map) {
            console.log('🗺️ Map successfully initialized and centered on Cambridge, MA');

            routeManager = new RouteManagerService(import.meta.env.VITE_ORS_API_KEY);

            const intersectionService = mapComponent.getIntersectionService();
            if (intersectionService) {
                routeManager.setIntersectionService(intersectionService);
            }

            const simulationService = mapComponent.getSimulationService();
            new UIControls(routeManager, simulationService);

            console.log('🎮 UI controls initialized');
            console.log('🗺️ Route generation system ready');

            routeManager.generateRoutes(5).then(routes => {
                console.log(`📍 Initial routes generated: ${routes.length}`);
                window.simulation.routes = routes;
            }).catch(error => {
                console.warn('⚠️ Initial route generation failed:', error);
            });

        }
    } catch (error) {
        console.error('❌ Failed to initialize application:', error);
    }
});