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
    intersectionId: string;
    probability: number;
}

export class CrashPredictionService {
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
        let baseProbability = 0.001;

        // Time-based risk factors
        const timeRisk = this.getTimeRiskFactor(timeOfDay);

        // Weather-based risk factors
        const weatherRisk = this.getWeatherRiskFactor(weather);

        // Intersection-specific risk (simplified based on ID hash)
        const intersectionRisk = this.getIntersectionRiskFactor(intersectionId);

        const finalProbability = baseProbability * timeRisk * weatherRisk * intersectionRisk;

        // Cap at 20% maximum probability
        return Math.min(finalProbability, 1);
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
        weather: string
    ): CrashPrediction {
        // Extract time of day in hours
        const timeOfDay = this.getTimeOfDayFromMs(currentTime);

        // Use the new simplified algorithm
        const probability = this.predictCrashProbability(
            intersection.id,
            timeOfDay,
            weather as 'clear' | 'clouds' | 'rain' | 'snow'
        );

        const shouldCrash = Math.random() < probability;

        const factors: CrashFactors = {
            timeOfDay,
            weather,
            intersectionId: intersection.id,
            probability
        };

        const prediction: CrashPrediction = {
            cyclistId: cyclist.id,
            intersectionId: intersection.id,
            probability,
            factors,
            shouldCrash,
            timestamp: Date.now()
        };

        if (shouldCrash) {
            this.dispatchEvent('crash-predicted', prediction);
        }

        return prediction;
    }

    private getTimeOfDayFromMs(timeMs: number): number {
        const hours = (timeMs / (1000 * 60 * 60)) % 24;
        return hours;
    }



    public destroy(): void {
        this.listeners.clear();
    }
}