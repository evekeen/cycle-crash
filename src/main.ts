import { SimulationState } from './types';
import { MapComponent } from './components/MapComponent';
import { RouteManagerService } from './services/RouteManagerService';
import { UIControls } from './components/UIControls';
import { StatisticsPanel } from './components/StatisticsPanel';

console.log('🚴‍♂️ Cambridge Bicycle Crash Simulation Starting...');

const initialState: SimulationState = {
    isRunning: false,
    isPaused: false,
    speed: 2,
    currentTime: 6 * 60 * 60 * 1000,
    weather: 'clear',
    cyclistCount: 1000,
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

            const intersectionService = mapComponent.getIntersectionService();
            if (intersectionService) {
                routeManager = new RouteManagerService(import.meta.env.VITE_ORS_API_KEY, intersectionService);
                window.routeManager = routeManager;
            } else {
                console.error('❌ IntersectionService not available');
                return;
            }

            const simulationService = mapComponent.getSimulationService();
            const crashAnimation = mapComponent.getCrashAnimation();
            const intersectionMonitor = mapComponent.getIntersectionMonitor();
            const crashPredictionService = mapComponent.getCrashPredictionService();

            if (simulationService && crashAnimation && intersectionMonitor && crashPredictionService) {
                simulationService.setCrashServices(crashAnimation, intersectionMonitor, crashPredictionService);
            }

            new UIControls(routeManager, simulationService);

            if (simulationService) {
                new StatisticsPanel(simulationService);
                console.log('📊 Statistics panel initialized');
            }

            console.log('🎮 UI controls initialized');
            console.log('🗺️ Route generation system ready');

            routeManager.generateRoutes(50).then(routes => {
                console.log(`📍 Routes ready: ${routes.length} routes (from cache or newly generated)`);
                window.simulation.routes = routes;
            }).catch(error => {
                console.warn('⚠️ Route initialization failed:', error);
            });

        }
    } catch (error) {
        console.error('❌ Failed to initialize application:', error);
    }
});