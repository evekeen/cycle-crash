import { SimulationState } from './types';
import { MapComponent } from './components/MapComponent';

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

document.addEventListener('DOMContentLoaded', () => {
    console.log('✅ DOM loaded, initializing map...');

    try {
        mapComponent = new MapComponent('map');
        const map = mapComponent.initialize();

        if (map) {
            console.log('🗺️ Map successfully initialized and centered on Cambridge, MA');
        }
    } catch (error) {
        console.error('❌ Failed to initialize map:', error);
    }
});