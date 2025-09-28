import L from 'leaflet';
import { RouteModel } from './Route';

export type CyclistStatus = 'waiting' | 'moving' | 'crashed' | 'completed';

export interface CyclistState {
    id: string;
    position: L.LatLng;
    route: RouteModel;
    progress: number;
    speed: number;
    startTime: number;
    status: CyclistStatus;
    departureDelay: number;
}

export class Cyclist {
    public readonly id: string;
    public position: L.LatLng;
    public readonly route: RouteModel;
    public progress: number = 0;
    public speed: number;
    public readonly startTime: number;
    public status: CyclistStatus = 'waiting';
    public departureDelay: number;

    private static readonly DEFAULT_SPEED = 5.5;
    private static readonly SPEED_VARIANCE = 0.3;

    constructor(id: string, route: RouteModel, startTime: number, departureDelay: number = 0) {
        this.id = id;
        this.route = route;
        this.position = route.startPoint;
        this.startTime = startTime;
        this.departureDelay = departureDelay;

        this.speed = this.generateRandomSpeed();
    }

    private generateRandomSpeed(): number {
        const baseSpeed = Cyclist.DEFAULT_SPEED;
        const variance = (Math.random() - 0.5) * 2 * Cyclist.SPEED_VARIANCE;
        return Math.max(3, baseSpeed + variance);
    }

    public update(currentTime: number, deltaTime: number): void {
        if (this.status === 'crashed' || this.status === 'completed') {
            return;
        }

        const actualStartTime = this.startTime + this.departureDelay;

        if (currentTime < actualStartTime) {
            this.status = 'waiting';
            return;
        }

        if (this.status === 'waiting') {
            this.status = 'moving';
        }

        if (this.status === 'moving') {
            this.updatePosition(deltaTime);
        }
    }

    private updatePosition(deltaTime: number): void {
        if (!this.route.isValid() || this.route.coordinates.length < 2) {
            console.warn(`⚠️ Invalid route for cyclist ${this.id}`);
            this.status = 'completed';
            return;
        }

        const speedInMetersPerSecond = this.speed;
        const distanceToMove = (speedInMetersPerSecond * deltaTime) / 1000;

        const newProgress = this.progress + (distanceToMove / this.route.distance);

        if (newProgress >= 1.0) {
            this.progress = 1.0;
            this.position = this.route.endPoint;
            this.status = 'completed';
            return;
        }

        this.progress = newProgress;
        this.position = this.calculatePositionAtProgress(this.progress);
    }

    private calculatePositionAtProgress(progress: number): L.LatLng {
        if (progress <= 0) {
            return this.route.startPoint;
        }

        if (progress >= 1) {
            return this.route.endPoint;
        }

        const coordinates = this.route.coordinates;
        if (coordinates.length < 2) {
            return this.route.startPoint;
        }

        const totalDistance = this.route.distance;
        const targetDistance = progress * totalDistance;

        let accumulatedDistance = 0;

        for (let i = 0; i < coordinates.length - 1; i++) {
            const segmentStart = coordinates[i];
            const segmentEnd = coordinates[i + 1];
            const segmentDistance = this.calculateDistance(segmentStart, segmentEnd);

            if (accumulatedDistance + segmentDistance >= targetDistance) {
                const remainingDistance = targetDistance - accumulatedDistance;
                const segmentProgress = remainingDistance / segmentDistance;

                return this.interpolatePosition(segmentStart, segmentEnd, segmentProgress);
            }

            accumulatedDistance += segmentDistance;
        }

        return this.route.endPoint;
    }

    private interpolatePosition(start: L.LatLng, end: L.LatLng, progress: number): L.LatLng {
        const lat = start.lat + (end.lat - start.lat) * progress;
        const lng = start.lng + (end.lng - start.lng) * progress;
        return L.latLng(lat, lng);
    }

    private calculateDistance(point1: L.LatLng, point2: L.LatLng): number {
        return point1.distanceTo(point2);
    }

    public crash(): void {
        this.status = 'crashed';
    }

    public getState(): CyclistState {
        return {
            id: this.id,
            position: this.position,
            route: this.route,
            progress: this.progress,
            speed: this.speed,
            startTime: this.startTime,
            status: this.status,
            departureDelay: this.departureDelay
        };
    }

    public isActive(): boolean {
        return this.status === 'moving' || this.status === 'waiting';
    }

    public isCompleted(): boolean {
        return this.status === 'completed' || this.status === 'crashed';
    }

    public getEstimatedTimeToComplete(): number {
        if (this.status === 'completed' || this.status === 'crashed') {
            return 0;
        }

        const remainingDistance = this.route.distance * (1 - this.progress);
        const speedInMetersPerSecond = this.speed;
        const remainingTimeInSeconds = remainingDistance / speedInMetersPerSecond;

        return remainingTimeInSeconds * 1000;
    }

    public static createFromRoute(route: RouteModel, index: number, startTime: number): Cyclist {
        const id = `cyclist_${index}_${route.id}`;
        const maxDelayMinutes = 5;
        const departureDelay = Math.random() * maxDelayMinutes * 60 * 1000;

        return new Cyclist(id, route, startTime, departureDelay);
    }
}