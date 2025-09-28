import { SimulationState } from './types';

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

document.addEventListener('DOMContentLoaded', () => {
    console.log('✅ DOM loaded, simulation ready');
    console.log('📋 Project setup complete - ready for map integration');
});