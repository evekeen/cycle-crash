import { RouteManagerService } from '../services/RouteManagerService';
import { SimulationService } from '../services/SimulationService';
import { ErrorDisplay } from './ErrorDisplay';

export class UIControls {
    private routeManager: RouteManagerService;
    private simulationService: SimulationService | null;
    private elements: { [key: string]: HTMLElement } = {};
    private errorDisplay: ErrorDisplay;

    constructor(routeManager: RouteManagerService, simulationService?: SimulationService | null) {
        this.routeManager = routeManager;
        this.simulationService = simulationService || null;
        this.errorDisplay = new ErrorDisplay();
        this.initializeElements();
        this.setupEventListeners();
        this.setupRouteManagerListeners();
        this.setupSimulationListeners();
    }

    private initializeElements(): void {
        const elementIds = [
            'weather-select',
            'cyclist-count',
            'speed-slider',
            'speed-display',
            'start-btn',
            'pause-btn',
            'reset-btn',
            'regenerate-routes-btn',
            'simulation-time'
        ];

        elementIds.forEach(id => {
            const element = document.getElementById(id);
            if (element) {
                this.elements[id] = element;
            } else {
                console.warn(`⚠️ UI element not found: ${id}`);
            }
        });
    }

    private setupEventListeners(): void {
        if (this.elements['speed-slider']) {
            this.elements['speed-slider'].addEventListener('input', (e) => {
                const target = e.target as HTMLInputElement;
                const speedValue = parseFloat(target.value);
                this.updateSpeedDisplay(speedValue);
                this.updateSimulationSpeed(speedValue);
            });
        }

        if (this.elements['cyclist-count']) {
            this.elements['cyclist-count'].addEventListener('change', (e) => {
                const target = e.target as HTMLInputElement;
                const count = parseInt(target.value);
                this.updateCyclistCount(count);
            });
        }

        if (this.elements['weather-select']) {
            this.elements['weather-select'].addEventListener('change', (e) => {
                const target = e.target as HTMLSelectElement;
                this.updateWeather(target.value);
            });
        }

        if (this.elements['start-btn']) {
            this.elements['start-btn'].addEventListener('click', () => {
                this.startSimulation();
            });
        }

        if (this.elements['pause-btn']) {
            this.elements['pause-btn'].addEventListener('click', () => {
                this.pauseSimulation();
            });
        }

        if (this.elements['reset-btn']) {
            this.elements['reset-btn'].addEventListener('click', () => {
                this.resetSimulation();
            });
        }

        if (this.elements['regenerate-routes-btn']) {
            this.elements['regenerate-routes-btn'].addEventListener('click', () => {
                this.regenerateRoutes();
            });
        }
    }

    private setupRouteManagerListeners(): void {
        RouteManagerService.addEventListener('generation-started', (event) => {
            this.onRouteGenerationStarted(event.detail);
        });

        RouteManagerService.addEventListener('generation-progress', (event) => {
            this.onRouteGenerationProgress(event.detail);
        });

        RouteManagerService.addEventListener('generation-completed', (event) => {
            this.onRouteGenerationCompleted(event.detail);
        });

        RouteManagerService.addEventListener('generation-error', (event) => {
            this.onRouteGenerationError(event.detail);
        });

        RouteManagerService.addEventListener('generation-finished', () => {
            this.onRouteGenerationFinished();
        });
    }

    private setupSimulationListeners(): void {
        if (this.simulationService) {
            this.simulationService.addEventListener('simulation-update', (stats: any) => {
                this.onSimulationUpdate(stats);
            });
        }
    }

    private updateSpeedDisplay(speed: number): void {
        if (this.elements['speed-display']) {
            this.elements['speed-display'].textContent = `${speed}x`;
        }

        window.simulation = {
            ...window.simulation,
            speed
        };
    }

    private updateSimulationSpeed(speed: number): void {
        console.log(`⚡ Simulation speed changed to ${speed}x`);

        if (this.simulationService) {
            this.simulationService.setTimeAcceleration(speed);
        }
    }

    private updateCyclistCount(count: number): void {
        if (count < 100 || count > 5000) {
            console.warn('⚠️ Cyclist count must be between 100 and 5000');
            return;
        }

        window.simulation = {
            ...window.simulation,
            cyclistCount: count
        };

        console.log(`👥 Cyclist count updated to ${count}`);
    }

    private updateWeather(weather: string): void {
        const validWeather = ['clear', 'clouds', 'rain', 'snow'];
        if (!validWeather.includes(weather)) {
            console.warn('⚠️ Invalid weather condition');
            return;
        }

        window.simulation = {
            ...window.simulation,
            weather: weather as any
        };

        console.log(`🌤️ Weather updated to ${weather}`);
    }

    private async startSimulation(): Promise<void> {
        console.log('▶️ Starting simulation...');

        if (!this.simulationService) {
            console.error('❌ Simulation service not available');
            this.errorDisplay.showError('Simulation system not initialized');
            return;
        }

        this.setButtonState('start-btn', false);
        this.setButtonState('pause-btn', true);

        const cyclistCount = window.simulation.cyclistCount;
        const existingRoutes = window.simulation.routes;

        try {
            let routesToUse = existingRoutes;

            if (!routesToUse || routesToUse.length === 0) {
                console.log('📍 No routes available, generating new routes...');
                routesToUse = await this.routeManager.generateRoutes(cyclistCount);
                window.simulation.routes = routesToUse;
            }

            console.log(`🗺️ Starting simulation with ${routesToUse.length} routes for ${cyclistCount} cyclists`);

            this.simulationService.startSimulation(routesToUse, cyclistCount);

            window.simulation = {
                ...window.simulation,
                isRunning: true,
                isPaused: false
            };

            this.errorDisplay.showSuccess(`Simulation started with ${cyclistCount} cyclists!`);

        } catch (error: any) {
            console.error('❌ Failed to start simulation:', error);
            this.setButtonState('start-btn', true);
            this.setButtonState('pause-btn', false);
            this.errorDisplay.showError('Failed to start simulation. Please try again.');
        }
    }

    private pauseSimulation(): void {
        console.log('⏸️ Toggling simulation pause...');

        if (!this.simulationService) {
            console.error('❌ Simulation service not available');
            return;
        }

        this.simulationService.pauseSimulation();

        const isPaused = window.simulation.isPaused;
        if (this.elements['pause-btn']) {
            this.elements['pause-btn'].textContent = isPaused ? 'Resume' : 'Pause';
        }

        console.log(isPaused ? '⏸️ Simulation paused' : '▶️ Simulation resumed');
    }

    private resetSimulation(): void {
        console.log('🔄 Resetting simulation...');

        if (this.simulationService) {
            this.simulationService.resetSimulation();
        }

        window.simulation = {
            ...window.simulation,
            isRunning: false,
            isPaused: false,
            currentTime: 6 * 60 * 60 * 1000,
            cyclists: []
        };

        this.setButtonState('start-btn', true);
        this.setButtonState('pause-btn', false);

        if (this.elements['pause-btn']) {
            this.elements['pause-btn'].textContent = 'Pause';
        }

        this.updateTimeDisplay(6 * 60 * 60 * 1000);

        console.log('✅ Simulation reset');
    }

    private async regenerateRoutes(): Promise<void> {
        console.log('🔄 Regenerating routes...');

        const cyclistCount = window.simulation.cyclistCount;

        try {
            const routes = await this.routeManager.regenerateRoutes(cyclistCount);

            // Update simulation state with new routes
            window.simulation = {
                ...window.simulation,
                routes: routes,
                cyclists: [] // Clear existing cyclists when routes change
            };

            console.log(`✅ Routes regenerated: ${routes.length} routes for ${cyclistCount} cyclists`);
        } catch (error: any) {
            console.error('❌ Failed to regenerate routes:', error);
            this.errorDisplay.showError('Failed to regenerate routes. Using cached routes instead.');
        }
    }

    private setButtonState(buttonId: string, enabled: boolean): void {
        const button = this.elements[buttonId] as HTMLButtonElement;
        if (button) {
            button.disabled = !enabled;
        }
    }

    private updateTimeDisplay(timeMs: number): void {
        if (!this.elements['simulation-time']) return;

        const displayTimeMultiplier = 10;
        const startTime = 6 * 60 * 60 * 1000; // 6 AM in milliseconds
        const elapsedTime = timeMs - startTime;
        const acceleratedTimeMs = elapsedTime * displayTimeMultiplier + startTime;
        const hours = Math.floor(acceleratedTimeMs / (1000 * 60 * 60)) % 24;
        const minutes = Math.floor(acceleratedTimeMs / (1000 * 60)) % 60;


        const period = hours >= 12 ? 'PM' : 'AM';
        let displayHours = hours;

        if (hours === 0) {
            displayHours = 12; // Midnight: 12:00 AM
        } else if (hours > 12) {
            displayHours = hours - 12; // PM hours: 1:00 PM - 11:00 PM
        }
        // 12:00 noon stays as 12

        const timeString = `${displayHours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')} ${period}`;
        this.elements['simulation-time'].textContent = timeString;
    }

    private onRouteGenerationStarted(data: any): void {
        console.log(`🔄 Route generation started for ${data.count} routes`);

        this.setButtonState('regenerate-routes-btn', false);

        if (this.elements['regenerate-routes-btn']) {
            this.elements['regenerate-routes-btn'].textContent = 'Generating...';
            this.elements['regenerate-routes-btn'].classList.add('loading');
        }
    }

    private onRouteGenerationProgress(data: any): void {
        const progress = Math.round((data.progress / data.total) * 100);
        console.log(`📊 Route generation progress: ${progress}%`);

        if (this.elements['regenerate-routes-btn']) {
            this.elements['regenerate-routes-btn'].textContent = `Generating... ${progress}%`;
        }
    }

    private onRouteGenerationCompleted(data: any): void {
        const source = data.fromCache ? 'cache' : 'API';
        console.log(`✅ Route generation completed: ${data.routes.length} routes from ${source}`);
    }

    private onRouteGenerationError(data: any): void {
        console.error('❌ Route generation error:', data.error);

        if (this.elements['regenerate-routes-btn']) {
            this.elements['regenerate-routes-btn'].textContent = 'Generation Failed';
            setTimeout(() => {
                if (this.elements['regenerate-routes-btn']) {
                    this.elements['regenerate-routes-btn'].textContent = 'ROUTES';
                }
            }, 2000);
        }
    }

    private onRouteGenerationFinished(): void {
        this.setButtonState('regenerate-routes-btn', true);

        if (this.elements['regenerate-routes-btn']) {
            this.elements['regenerate-routes-btn'].textContent = 'ROUTES';
            this.elements['regenerate-routes-btn'].classList.remove('loading');
        }
    }

    private onSimulationUpdate(_stats: any): void {
        if (window.simulation?.currentTime) {
            this.updateTimeDisplay(window.simulation.currentTime);
        }
    }

    public getControlValues() {
        return {
            weather: (this.elements['weather-select'] as HTMLSelectElement)?.value || 'clear',
            cyclistCount: parseInt((this.elements['cyclist-count'] as HTMLInputElement)?.value || '500'),
            speed: parseFloat((this.elements['speed-slider'] as HTMLInputElement)?.value || '2')
        };
    }

    public destroy(): void {
        RouteManagerService.removeEventListener('generation-started', this.onRouteGenerationStarted);
        RouteManagerService.removeEventListener('generation-progress', this.onRouteGenerationProgress);
        RouteManagerService.removeEventListener('generation-completed', this.onRouteGenerationCompleted);
        RouteManagerService.removeEventListener('generation-error', this.onRouteGenerationError);
        RouteManagerService.removeEventListener('generation-finished', this.onRouteGenerationFinished);

        this.errorDisplay.destroy();
    }
}