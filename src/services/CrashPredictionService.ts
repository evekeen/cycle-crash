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

    /**
     * Simplified crash prediction function for TensorFlow.js integration
     * @param intersectionId - Unique identifier for the intersection
     * @param timeOfDay - Hour of day (0-23)
     * @param weather - Weather condition: 'clear', 'clouds', 'rain', 'snow'
     * @returns Probability of crash (0-1)
     */
    public predictCrashProbability(
        intersectionId: string,
        timeOfDay: number,
        weather: 'clear' | 'clouds' | 'rain' | 'snow'
    ): number {
        // TODO: Replace with actual TensorFlow.js model call

        // Placeholder implementation using simplified rules
        let baseProbability = 0.01;

        // Time-based risk factors
        const timeRisk = this.getTimeRiskFactor(timeOfDay);

        // Weather-based risk factors
        const weatherRisk = this.getWeatherRiskFactor(weather);

        // Intersection-specific risk (simplified based on ID hash)
        const intersectionRisk = this.getIntersectionRiskFactor(intersectionId);

        const finalProbability = baseProbability * timeRisk * weatherRisk * intersectionRisk;

        // Cap at 20% maximum probability
        return Math.min(finalProbability, 0.2);
    }

    private getTimeRiskFactor(hour: number): number {
        // Rush hours are riskier
        if ((hour >= 7 && hour <= 9) || (hour >= 16 && hour <= 18)) {
            return 2.5;
        }
        // Lunch time peak
        if (hour >= 11 && hour <= 13) {
            return 2.0;
        }
        // Evening commute
        if (hour >= 17 && hour <= 19) {
            return 1.8;
        }
        // Late night/early morning is safer
        if (hour >= 22 || hour <= 5) {
            return 0.3;
        }
        return 1.0;
    }

    private getWeatherRiskFactor(weather: 'clear' | 'clouds' | 'rain' | 'snow'): number {
        switch (weather) {
            case 'clear':
                return 1.0;
            case 'clouds':
                return 1.1;
            case 'rain':
                return 1.6;
            case 'snow':
                return 2.2;
            default:
                return 1.0;
        }
    }

    private getIntersectionRiskFactor(intersectionId: string): number {
        // Simple hash-based risk factor for consistent results per intersection
        const hash = intersectionId.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
        const normalized = (hash % 100) / 100; // 0-1
        return 0.8 + (normalized * 0.4); // 0.8 - 1.2 multiplier
    }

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

        return Math.min(probability, 0.2);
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
            case 'clear':
            case 'sunny': // Legacy support
                return 1.0;
            case 'clouds':
                return 1.1;
            case 'rain':
                return 1.6;
            case 'snow':
                return 2.2;
            case 'fog': // Legacy support
                return 1.3;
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