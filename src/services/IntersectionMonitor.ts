import L from 'leaflet';
import { Cyclist } from '../models/Cyclist';
import { Intersection } from '../types';

export interface IntersectionEvent {
    type: 'enter' | 'exit';
    cyclistId: string;
    intersectionId: string;
    timestamp: number;
    position: L.LatLng;
}

export interface IntersectionState {
    intersectionId: string;
    cyclists: Set<string>;
    lastUpdate: number;
    trafficDensity: number;
}

export class IntersectionMonitor {
    private intersectionStates = new Map<string, IntersectionState>();
    private cyclistIntersections = new Map<string, string | null>();
    private listeners: Map<string, Function[]> = new Map();

    private readonly DETECTION_RADIUS = 25;
    private readonly TRAFFIC_UPDATE_INTERVAL = 5000;
    private lastTrafficUpdate = 0;

    constructor(private intersections: Intersection[]) {
        this.initializeIntersectionStates();
        this.setupEventListeners();
    }

    private setupEventListeners(): void {
        ['cyclist-entered-intersection', 'cyclist-exited-intersection', 'traffic-updated'].forEach(event => {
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

    private initializeIntersectionStates(): void {
        this.intersections.forEach(intersection => {
            this.intersectionStates.set(intersection.id, {
                intersectionId: intersection.id,
                cyclists: new Set(),
                lastUpdate: Date.now(),
                trafficDensity: intersection.trafficDensity
            });
        });

        console.log(`🔍 Initialized intersection monitoring for ${this.intersections.length} intersections`);
    }

    public updateCyclistPositions(cyclists: Cyclist[], currentTime: number): IntersectionEvent[] {
        const events: IntersectionEvent[] = [];

        cyclists.forEach(cyclist => {
            if (cyclist.status !== 'moving') {
                this.handleCyclistExit(cyclist.id, events, currentTime);
                return;
            }

            const currentIntersection = this.findIntersectionForCyclist(cyclist);
            const previousIntersection = this.cyclistIntersections.get(cyclist.id);

            if (currentIntersection && previousIntersection !== currentIntersection.id) {
                this.handleCyclistEnter(cyclist, currentIntersection, events, currentTime);
            } else if (!currentIntersection && previousIntersection) {
                this.handleCyclistExit(cyclist.id, events, currentTime);
            }
        });

        this.updateTrafficDensities(currentTime);

        return events;
    }

    private findIntersectionForCyclist(cyclist: Cyclist): Intersection | null {
        for (const intersection of this.intersections) {
            const distance = cyclist.position.distanceTo(intersection.location);
            if (distance <= this.DETECTION_RADIUS) {
                return intersection;
            }
        }
        return null;
    }

    private handleCyclistEnter(
        cyclist: Cyclist,
        intersection: Intersection,
        events: IntersectionEvent[],
        currentTime: number
    ): void {
        const previousIntersection = this.cyclistIntersections.get(cyclist.id);

        if (previousIntersection) {
            this.removeCyclistFromIntersection(cyclist.id, previousIntersection);
        }

        this.addCyclistToIntersection(cyclist.id, intersection.id);

        const event: IntersectionEvent = {
            type: 'enter',
            cyclistId: cyclist.id,
            intersectionId: intersection.id,
            timestamp: currentTime,
            position: cyclist.position
        };

        events.push(event);
        this.dispatchEvent('cyclist-entered-intersection', event);
    }

    private handleCyclistExit(cyclistId: string, events: IntersectionEvent[], currentTime: number): void {
        const previousIntersection = this.cyclistIntersections.get(cyclistId);

        if (previousIntersection) {
            this.removeCyclistFromIntersection(cyclistId, previousIntersection);

            const event: IntersectionEvent = {
                type: 'exit',
                cyclistId,
                intersectionId: previousIntersection,
                timestamp: currentTime,
                position: L.latLng(0, 0)
            };

            events.push(event);
            this.dispatchEvent('cyclist-exited-intersection', event);
        }
    }

    private addCyclistToIntersection(cyclistId: string, intersectionId: string): void {
        const state = this.intersectionStates.get(intersectionId);
        if (state) {
            state.cyclists.add(cyclistId);
            state.lastUpdate = Date.now();
        }
        this.cyclistIntersections.set(cyclistId, intersectionId);
    }

    private removeCyclistFromIntersection(cyclistId: string, intersectionId: string): void {
        const state = this.intersectionStates.get(intersectionId);
        if (state) {
            state.cyclists.delete(cyclistId);
            state.lastUpdate = Date.now();
        }
        this.cyclistIntersections.set(cyclistId, null);
    }

    private updateTrafficDensities(currentTime: number): void {
        if (currentTime - this.lastTrafficUpdate < this.TRAFFIC_UPDATE_INTERVAL) {
            return;
        }

        this.intersectionStates.forEach((state, intersectionId) => {
            const baseIntersection = this.intersections.find(i => i.id === intersectionId);
            if (!baseIntersection) return;

            const cyclistCount = state.cyclists.size;
            const timeOfDay = this.getTimeOfDayFromMs(currentTime);

            const timeMultiplier = this.getTimeTrafficMultiplier(timeOfDay);
            const cyclistMultiplier = Math.min(1 + (cyclistCount * 0.1), 2.0);

            const newDensity = Math.min(
                baseIntersection.trafficDensity * timeMultiplier * cyclistMultiplier,
                1.0
            );

            if (Math.abs(state.trafficDensity - newDensity) > 0.05) {
                state.trafficDensity = newDensity;

                this.dispatchEvent('traffic-updated', {
                    intersectionId,
                    oldDensity: state.trafficDensity,
                    newDensity,
                    cyclistCount,
                    timeOfDay
                });
            }
        });

        this.lastTrafficUpdate = currentTime;
    }

    private getTimeOfDayFromMs(timeMs: number): number {
        return (timeMs / (1000 * 60 * 60)) % 24;
    }

    private getTimeTrafficMultiplier(hour: number): number {
        if (hour >= 7 && hour <= 9) return 1.5;
        if (hour >= 12 && hour <= 13) return 1.3;
        if (hour >= 16.5 && hour <= 18) return 1.8;
        if (hour >= 22 || hour <= 5) return 0.4;
        return 1.0;
    }

    public getCyclistsAtIntersection(intersectionId: string): string[] {
        const state = this.intersectionStates.get(intersectionId);
        return state ? Array.from(state.cyclists) : [];
    }

    public getIntersectionForCyclist(cyclistId: string): string | null {
        return this.cyclistIntersections.get(cyclistId) || null;
    }

    public getIntersectionState(intersectionId: string): IntersectionState | undefined {
        return this.intersectionStates.get(intersectionId);
    }

    public getAllIntersectionStates(): Map<string, IntersectionState> {
        return new Map(this.intersectionStates);
    }

    public getTrafficDensity(intersectionId: string): number {
        const state = this.intersectionStates.get(intersectionId);
        return state ? state.trafficDensity : 0;
    }

    public isIntersectionCrowded(intersectionId: string, threshold: number = 3): boolean {
        const state = this.intersectionStates.get(intersectionId);
        return state ? state.cyclists.size >= threshold : false;
    }

    public getIntersectionStatistics(): {
        totalIntersections: number;
        activeIntersections: number;
        totalCyclists: number;
        averageTrafficDensity: number;
        busiestIntersection: string | null;
    } {
        let totalCyclists = 0;
        let totalDensity = 0;
        let activeIntersections = 0;
        let busiestIntersection: string | null = null;
        let maxCyclists = 0;

        this.intersectionStates.forEach((state, intersectionId) => {
            totalCyclists += state.cyclists.size;
            totalDensity += state.trafficDensity;

            if (state.cyclists.size > 0) {
                activeIntersections++;
            }

            if (state.cyclists.size > maxCyclists) {
                maxCyclists = state.cyclists.size;
                busiestIntersection = intersectionId;
            }
        });

        return {
            totalIntersections: this.intersectionStates.size,
            activeIntersections,
            totalCyclists,
            averageTrafficDensity: totalDensity / this.intersectionStates.size,
            busiestIntersection
        };
    }

    public clearCyclist(cyclistId: string): void {
        const intersectionId = this.cyclistIntersections.get(cyclistId);
        if (intersectionId) {
            this.removeCyclistFromIntersection(cyclistId, intersectionId);
        }
    }

    public getIntersectionLocation(intersectionId: string): L.LatLng | null {
        const intersection = this.intersections.find(i => i.id === intersectionId);
        return intersection ? intersection.location : null;
    }

    public reset(): void {
        this.cyclistIntersections.clear();
        this.intersectionStates.forEach(state => {
            state.cyclists.clear();
            state.lastUpdate = Date.now();
        });
        console.log('🔄 Intersection monitor reset');
    }

    public destroy(): void {
        this.reset();
        this.listeners.clear();
    }
}