import L from 'leaflet';
import { Cyclist } from '../models/Cyclist';
import { Intersection } from '../types';

export interface CrashPrediction {
    cyclistId: string;
    intersectionId: string;
    probability: number;
    factors: CrashFactors;
    shouldCrash: boolean;
    timestamp: number;
}

export interface CrashFactors {
    timeOfDay: number;
    weather: string;
    trafficDensity: number;
    speed: number;
    baseProbability: number;
    timeMultiplier: number;
    weatherMultiplier: number;
    trafficMultiplier: number;
    speedMultiplier: number;
}

export class CrashPredictionService {
    private static readonly BASE_CRASH_PROBABILITY = 0.02;
    private static readonly INTERSECTION_RADIUS = 25;

    private readonly listeners: Map<string, Function[]> = new Map();

    constructor() {
        this.setupEventListeners();
    }

    private setupEventListeners(): void {
        ['crash-predicted', 'crash-occurred'].forEach(event => {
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

    public evaluateCrashRisk(
        cyclist: Cyclist,
        intersection: Intersection,
        currentTime: number,
        weather: string,
        cyclistsAtIntersection: number = 1
    ): CrashPrediction {
        const factors = this.calculateCrashFactors(
            cyclist,
            intersection,
            currentTime,
            weather,
            cyclistsAtIntersection
        );

        const finalProbability = this.calculateFinalProbability(factors);
        const shouldCrash = Math.random() < finalProbability;

        const prediction: CrashPrediction = {
            cyclistId: cyclist.id,
            intersectionId: intersection.id,
            probability: finalProbability,
            factors,
            shouldCrash,
            timestamp: Date.now()
        };

        if (shouldCrash) {
            console.log(`💥 Crash predicted for cyclist ${cyclist.id} at ${intersection.id}`, prediction);
            this.dispatchEvent('crash-predicted', prediction);
        }

        return prediction;
    }

    private calculateCrashFactors(
        cyclist: Cyclist,
        intersection: Intersection,
        currentTime: number,
        weather: string,
        cyclistsAtIntersection: number
    ): CrashFactors {
        const timeOfDay = this.getTimeOfDayFromMs(currentTime);
        const timeMultiplier = this.getTimeRiskMultiplier(timeOfDay);
        const weatherMultiplier = this.getWeatherRiskMultiplier(weather);
        const trafficMultiplier = this.getTrafficRiskMultiplier(intersection, cyclistsAtIntersection);
        const speedMultiplier = this.getSpeedRiskMultiplier(cyclist.speed);

        return {
            timeOfDay,
            weather,
            trafficDensity: intersection.trafficDensity,
            speed: cyclist.speed,
            baseProbability: CrashPredictionService.BASE_CRASH_PROBABILITY,
            timeMultiplier,
            weatherMultiplier,
            trafficMultiplier,
            speedMultiplier
        };
    }

    private calculateFinalProbability(factors: CrashFactors): number {
        const probability = factors.baseProbability *
                          factors.timeMultiplier *
                          factors.weatherMultiplier *
                          factors.trafficMultiplier *
                          factors.speedMultiplier;

        return Math.max(probability, 0.9);
    }

    private getTimeOfDayFromMs(timeMs: number): number {
        const hours = (timeMs / (1000 * 60 * 60)) % 24;
        return hours;
    }

    private getTimeRiskMultiplier(hour: number): number {
        if (Math.abs(hour - 12) < 0.5) {
            return 2.0;
        }
        if (Math.abs(hour - 16.5) < 0.5) {
            return 3.0;
        }
        if (hour >= 7 && hour <= 9) {
            return 1.5;
        }
        if (hour >= 17 && hour <= 19) {
            return 1.8;
        }
        if (hour >= 22 || hour <= 5) {
            return 0.3;
        }
        return 1.0;
    }

    private getWeatherRiskMultiplier(weather: string): number {
        switch (weather.toLowerCase()) {
            case 'rain':
                return 1.5;
            case 'snow':
                return 2.0;
            case 'fog':
                return 1.3;
            case 'sunny':
            default:
                return 1.0;
        }
    }

    private getTrafficRiskMultiplier(intersection: Intersection, cyclistsPresent: number): number {
        const baseTrafficRisk = intersection.trafficDensity > 0.8 ? 1.5 :
                               intersection.trafficDensity > 0.6 ? 1.2 : 1.0;

        const congestionRisk = cyclistsPresent > 3 ? 1.3 :
                              cyclistsPresent > 1 ? 1.1 : 1.0;

        return baseTrafficRisk * congestionRisk;
    }

    private getSpeedRiskMultiplier(speed: number): number {
        if (speed > 8) {
            return 1.4;
        } else if (speed > 6) {
            return 1.2;
        } else if (speed < 3) {
            return 0.8;
        }
        return 1.0;
    }

    public isInIntersection(cyclistPosition: L.LatLng, intersection: Intersection): boolean {
        const distance = cyclistPosition.distanceTo(intersection.location);
        return distance <= CrashPredictionService.INTERSECTION_RADIUS;
    }

    public checkMultipleCyclists(
        cyclists: Cyclist[],
        intersections: Intersection[],
        currentTime: number,
        weather: string
    ): CrashPrediction[] {
        const predictions: CrashPrediction[] = [];
        const intersectionCyclistCount = new Map<string, number>();

        intersections.forEach(intersection => {
            const cyclistsAtIntersection = cyclists.filter(cyclist =>
                cyclist.status === 'moving' &&
                this.isInIntersection(cyclist.position, intersection)
            );

            intersectionCyclistCount.set(intersection.id, cyclistsAtIntersection.length);

            cyclistsAtIntersection.forEach(cyclist => {
                const prediction = this.evaluateCrashRisk(
                    cyclist,
                    intersection,
                    currentTime,
                    weather,
                    cyclistsAtIntersection.length
                );
                predictions.push(prediction);
            });
        });

        return predictions;
    }

    public getCrashStatistics(): {
        totalPredictions: number;
        actualCrashes: number;
        crashRate: number;
        highestRiskIntersection: string | null;
        highestRiskTime: number | null;
    } {
        return {
            totalPredictions: 0,
            actualCrashes: 0,
            crashRate: 0,
            highestRiskIntersection: null,
            highestRiskTime: null
        };
    }

    public simulateAPIFailure(): boolean {
        return Math.random() < 0.05;
    }

    public async predictCrashAsync(
        cyclist: Cyclist,
        intersection: Intersection,
        currentTime: number,
        weather: string
    ): Promise<CrashPrediction> {
        return new Promise((resolve, reject) => {
            setTimeout(() => {
                if (this.simulateAPIFailure()) {
                    reject(new Error('Crash prediction API unavailable'));
                    return;
                }

                const prediction = this.evaluateCrashRisk(cyclist, intersection, currentTime, weather);
                resolve(prediction);
            }, Math.random() * 50 + 10);
        });
    }

    public getHighRiskPeriods(): Array<{ start: number; end: number; riskLevel: string }> {
        return [
            { start: 11.5, end: 12.5, riskLevel: 'high' },
            { start: 16, end: 17, riskLevel: 'very high' },
            { start: 7, end: 9, riskLevel: 'medium' },
            { start: 17, end: 19, riskLevel: 'medium-high' }
        ];
    }

    public destroy(): void {
        this.listeners.clear();
    }
}