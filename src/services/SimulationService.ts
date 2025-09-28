import { Cyclist } from '../models/Cyclist';
import { RouteModel } from '../models/Route';
import { CyclistRenderer } from '../components/CyclistRenderer';
import { CrashAnimation } from '../components/CrashAnimation';
import { IntersectionMonitor } from './IntersectionMonitor';
import { CrashPredictionService, CrashPrediction } from './CrashPredictionService';

export interface SimulationStats {
    totalCyclists: number;
    activeCyclists: number;
    completedCyclists: number;
    crashedCyclists: number;
    totalCrashes: number;
    initialCyclistCount: number;
    elapsedTime: number;
    simulatedTime: number;
}

export class SimulationService {
    private cyclists: Cyclist[] = [];
    private cyclistRenderer: CyclistRenderer;
    private crashAnimation: CrashAnimation | null = null;
    private intersectionMonitor: IntersectionMonitor | null = null;
    private crashPredictionService: CrashPredictionService | null = null;
    private animationId: number | null = null;
    private lastFrameTime: number = 0;
    private isRunning: boolean = false;
    private isPaused: boolean = false;

    private readonly TARGET_FPS = 30;
    private readonly FRAME_INTERVAL = 1000 / this.TARGET_FPS;
    private timeAcceleration: number = 60; // Default to 60 (2x speed * 30 base)
    private totalCrashes: number = 0;
    private initialCyclistCount: number = 0;

    private listeners: Map<string, Function[]> = new Map();

    constructor(cyclistRenderer: CyclistRenderer) {
        this.cyclistRenderer = cyclistRenderer;
        this.setupEventListeners();
    }

    public setCrashServices(
        crashAnimation: CrashAnimation,
        intersectionMonitor: IntersectionMonitor,
        crashPredictionService: CrashPredictionService
    ): void {
        this.crashAnimation = crashAnimation;
        this.intersectionMonitor = intersectionMonitor;
        this.crashPredictionService = crashPredictionService;
        console.log('💥 Crash detection services connected to simulation');
    }

    private setupEventListeners(): void {
        ['cyclist-completed', 'cyclist-crashed', 'simulation-update', 'simulation-ended'].forEach(event => {
            this.listeners.set(event, []);
        });
    }

    public addEventListener(event: string, callback: Function): void {
        if (!this.listeners.has(event)) {
            this.listeners.set(event, []);
        }
        this.listeners.get(event)!.push(callback);
    }

    public removeEventListener(event: string, callback: Function): void {
        const callbacks = this.listeners.get(event);
        if (callbacks) {
            const index = callbacks.indexOf(callback);
            if (index > -1) {
                callbacks.splice(index, 1);
            }
        }
    }

    private dispatchEvent(event: string, data?: any): void {
        const callbacks = this.listeners.get(event);
        if (callbacks) {
            callbacks.forEach(callback => callback(data));
        }
    }

    public startSimulation(routes: RouteModel[], cyclistCount: number): void {
        if (this.isRunning) {
            console.warn('⚠️ Simulation is already running');
            return;
        }

        console.log(`🚴‍♂️ Starting simulation with ${cyclistCount} cyclists on ${routes.length} routes`);

        this.initialCyclistCount = cyclistCount;
        this.createCyclists(routes, cyclistCount);
        this.isRunning = true;
        this.isPaused = false;
        this.lastFrameTime = performance.now();

        this.startAnimationLoop();

        this.dispatchEvent('simulation-update', this.getStats());
    }

    private createCyclists(routes: RouteModel[], cyclistCount: number): void {
        this.clearCyclists();

        const validRoutes = routes.filter(route => route.isValid());
        if (validRoutes.length === 0) {
            console.error('❌ No valid routes available for cyclists');
            return;
        }

        const currentSimTime = window.simulation?.currentTime || 6 * 60 * 60 * 1000;
        const maxStagger = (18 * 60 * 60 * 1000) / 10; // 1.8 hours real time (displays as 18 hours with 10x multiplier)

        for (let i = 0; i < cyclistCount; i++) {
            const randomIndex = Math.floor(Math.random() * validRoutes.length);
            const route = validRoutes[randomIndex];
            const staggerDelay = (i / cyclistCount) * maxStagger;

            const cyclist = Cyclist.createFromRoute(route, i, currentSimTime);
            cyclist.departureDelay = staggerDelay;

            this.cyclists.push(cyclist);
            this.cyclistRenderer.addCyclist(cyclist);
        }

        console.log(`👥 Created ${this.cyclists.length} cyclists with randomly distributed routes from ${validRoutes.length} available routes`);
    }

    private startAnimationLoop(): void {
        if (!this.isRunning || this.animationId !== null) {
            return;
        }

        const animate = (currentTime: number) => {
            if (!this.isRunning) {
                return;
            }

            const deltaTime = currentTime - this.lastFrameTime;

            if (deltaTime >= this.FRAME_INTERVAL) {
                const clampedDelta = Math.min(deltaTime, this.FRAME_INTERVAL * 2);
                this.updateSimulation(clampedDelta);
                this.lastFrameTime = currentTime;
            }

            this.animationId = requestAnimationFrame(animate);
        };

        this.animationId = requestAnimationFrame(animate);
        console.log('🎬 Animation loop started');
    }

    private updateSimulation(deltaTime: number): void {
        if (this.isPaused) {
            return;
        }

        const acceleratedDelta = deltaTime * this.timeAcceleration;
        const currentSimTime = window.simulation?.currentTime || 6 * 60 * 60 * 1000;
        const newSimTime = currentSimTime + acceleratedDelta;

        this.updateCyclists(newSimTime, acceleratedDelta);
        this.updateIntersectionMonitoring(newSimTime);
        this.checkForCrashes(newSimTime);
        this.updateGlobalState(newSimTime);
        this.cyclistRenderer.updateAll(this.getActiveCyclists());

        this.checkSimulationEnd();

        this.dispatchEvent('simulation-update', this.getStats());
    }

    private updateCyclists(currentTime: number, deltaTime: number): void {
        const cyclistsToRemove: string[] = [];

        this.cyclists.forEach(cyclist => {
            const previousStatus = cyclist.status;
            cyclist.update(currentTime, deltaTime);

            if (previousStatus !== cyclist.status) {
                this.handleStatusChange(cyclist);
            }

            // Immediately mark for removal when completed or crashed
            if (cyclist.status === 'completed' || cyclist.status === 'crashed') {
                cyclistsToRemove.push(cyclist.id);
            }
        });

        // Remove cyclists from renderer only (keep in array for stats)
        cyclistsToRemove.forEach(cyclistId => {
            this.cyclistRenderer.removeCyclist(cyclistId);
        });
    }

    private updateIntersectionMonitoring(currentTime: number): void {
        if (!this.intersectionMonitor) return;

        const activeCyclists = this.getActiveCyclists();
        this.intersectionMonitor.updateCyclistPositions(activeCyclists, currentTime);
    }

    private checkForCrashes(currentTime: number): void {
        if (!this.crashPredictionService || !this.intersectionMonitor || !this.crashAnimation) {
            return;
        }

        const activeCyclists = this.getActiveCyclists();
        const weather = window.simulation?.weather || 'clear';

        activeCyclists.forEach(cyclist => {
            const intersectionId = this.intersectionMonitor!.getIntersectionForCyclist(cyclist.id);
            if (!intersectionId) return;

            const intersectionState = this.intersectionMonitor!.getIntersectionState(intersectionId);
            if (!intersectionState) return;

            const intersectionLocation = this.intersectionMonitor!.getIntersectionLocation(intersectionId);
            if (!intersectionLocation) return;

            const intersection = {
                id: intersectionId,
                location: intersectionLocation,
                type: 'major' as const,
                trafficDensity: intersectionState.trafficDensity
            };

            try {
                const prediction = this.crashPredictionService!.evaluateCrashRisk(
                    cyclist,
                    intersection,
                    currentTime,
                    weather,
                    intersectionState.cyclists.size
                );

                if (prediction.shouldCrash) {
                    this.handleCrash(cyclist, intersectionId, prediction, intersectionLocation);
                }
            } catch (error) {
                console.warn(`⚠️ Crash prediction failed for cyclist ${cyclist.id}:`, error);
            }
        });
    }

    private handleCrash(cyclist: Cyclist, intersectionId: string, prediction: CrashPrediction, intersectionLocation: L.LatLng): void {
        if (!this.crashAnimation) return;

        cyclist.crash();
        this.totalCrashes++;

        this.crashAnimation.createCrashAnimation(
            intersectionLocation,
            cyclist.id,
            intersectionId,
            {
                duration: 4000,
                size: 35,
                color: '#ff4444',
                fadeOut: true,
                sound: true
            }
        );

        this.intersectionMonitor?.clearCyclist(cyclist.id);

        // Immediately remove the crashed cyclist from the renderer
        this.cyclistRenderer.removeCyclist(cyclist.id);

        console.log(`💥 Crash occurred: Cyclist ${cyclist.id} at intersection ${intersectionId}`, {
            probability: prediction.probability,
            factors: prediction.factors
        });

        this.dispatchEvent('cyclist-crashed', {
            cyclist: cyclist.getState(),
            intersectionId,
            prediction
        });
    }

    private handleStatusChange(cyclist: Cyclist): void {
        if (cyclist.status === 'completed') {
            this.dispatchEvent('cyclist-completed', cyclist.getState());
        } else if (cyclist.status === 'crashed') {
            this.dispatchEvent('cyclist-crashed', cyclist.getState());
        }
    }

    private updateGlobalState(newSimTime: number): void {
        if (window.simulation) {
            window.simulation = {
                ...window.simulation,
                currentTime: newSimTime,
                cyclists: this.cyclists.map(c => c.getState())
            };
        }
    }

    private checkSimulationEnd(): void {
        const currentSimTime = window.simulation?.currentTime || 6 * 60 * 60 * 1000;
        const endTime = 24 * 60 * 60 * 1000; // Midnight (24:00)

        // Check if we've reached midnight (end of day)
        if (currentSimTime >= endTime) {
            console.log('🌙 Simulation ended: Reached midnight (24:00)');
            this.stopSimulation();
            this.dispatchEvent('simulation-ended', this.getStats());
            return;
        }

        // Check if all cyclists have finished
        const activeCyclists = this.getActiveCyclists();
        if (activeCyclists.length === 0 && this.cyclists.length > 0) {
            console.log('🏁 All cyclists have completed their routes');
            this.stopSimulation();
            this.dispatchEvent('simulation-ended', this.getStats());
        }
    }

    public pauseSimulation(): void {
        if (!this.isRunning) {
            return;
        }

        this.isPaused = !this.isPaused;
        console.log(this.isPaused ? '⏸️ Simulation paused' : '▶️ Simulation resumed');

        if (window.simulation) {
            window.simulation.isPaused = this.isPaused;
        }
    }

    public stopSimulation(): void {
        if (!this.isRunning) {
            return;
        }

        this.isRunning = false;
        this.isPaused = false;

        if (this.animationId !== null) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }

        console.log('🛑 Simulation stopped');

        if (window.simulation) {
            window.simulation.isRunning = false;
            window.simulation.isPaused = false;
        }
    }

    public resetSimulation(): void {
        this.stopSimulation();
        this.clearCyclists();
        this.totalCrashes = 0;
        this.initialCyclistCount = 0;

        if (this.intersectionMonitor) {
            this.intersectionMonitor.reset();
        }

        if (this.crashAnimation) {
            this.crashAnimation.clearAllCrashes();
        }

        if (window.simulation) {
            window.simulation = {
                ...window.simulation,
                currentTime: 6 * 60 * 60 * 1000,
                cyclists: []
            };
        }

        console.log('🔄 Simulation reset');
    }

    private clearCyclists(): void {
        this.cyclists = [];
        this.cyclistRenderer.clear();
    }

    private removeCyclist(cyclistId: string): void {
        const index = this.cyclists.findIndex(c => c.id === cyclistId);
        if (index > -1) {
            this.cyclists.splice(index, 1);
        }
    }

    public getActiveCyclists(): Cyclist[] {
        return this.cyclists.filter(cyclist => cyclist.isActive());
    }

    public getAllCyclists(): Cyclist[] {
        return [...this.cyclists];
    }

    public getCyclist(cyclistId: string): Cyclist | undefined {
        return this.cyclists.find(c => c.id === cyclistId);
    }

    public getStats(): SimulationStats {
        const totalCyclists = this.initialCyclistCount;
        const activeCyclists = this.getActiveCyclists().length;
        const completedCyclists = this.cyclists.filter(c => c.status === 'completed').length;
        const crashedCyclists = this.cyclists.filter(c => c.status === 'crashed').length;

        const currentTime = window.simulation?.currentTime || 6 * 60 * 60 * 1000;
        const startTime = 6 * 60 * 60 * 1000;
        const elapsedTime = currentTime - startTime;

        return {
            totalCyclists,
            activeCyclists,
            completedCyclists,
            crashedCyclists,
            totalCrashes: this.totalCrashes,
            initialCyclistCount: this.initialCyclistCount,
            elapsedTime: elapsedTime / this.timeAcceleration,
            simulatedTime: elapsedTime
        };
    }

    public isSimulationRunning(): boolean {
        return this.isRunning;
    }

    public isSimulationPaused(): boolean {
        return this.isPaused;
    }

    public setTimeAcceleration(speedMultiplier: number): void {
        if (speedMultiplier < 0.1 || speedMultiplier > 10) {
            console.warn('⚠️ Speed multiplier must be between 0.1x and 10x');
            return;
        }

        // Base acceleration is 30, so 2x speed = 60 total acceleration
        const baseAcceleration = 30;
        this.timeAcceleration = baseAcceleration * speedMultiplier;

        console.log(`⏱️ Time acceleration set to ${speedMultiplier}x (${this.timeAcceleration} total acceleration)`);
    }

    public crashCyclist(cyclistId: string): void {
        const cyclist = this.getCyclist(cyclistId);
        if (cyclist && cyclist.isActive()) {
            cyclist.crash();
            this.dispatchEvent('cyclist-crashed', cyclist.getState());
            console.log(`💥 Cyclist ${cyclistId} crashed`);
        }
    }

    public focusOnCyclist(cyclistId: string): void {
        this.cyclistRenderer.focusOnCyclist(cyclistId);
    }

    public destroy(): void {
        this.stopSimulation();
        this.clearCyclists();
        this.listeners.clear();
    }
}