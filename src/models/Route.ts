import L from 'leaflet';
import { Route, Intersection } from '../types';

export class RouteModel implements Route {
    public id: string;
    public coordinates: L.LatLng[];
    public startPoint: L.LatLng;
    public endPoint: L.LatLng;
    public distance: number;
    public duration: number;
    public intersections: Intersection[];

    constructor(
        id: string,
        coordinates: L.LatLng[],
        startPoint: L.LatLng,
        endPoint: L.LatLng,
        distance: number,
        duration: number,
        intersections: Intersection[] = []
    ) {
        this.id = id;
        this.coordinates = coordinates;
        this.startPoint = startPoint;
        this.endPoint = endPoint;
        this.distance = distance;
        this.duration = duration;
        this.intersections = intersections;
    }

    public static fromGeoJSON(geoData: any, startPoint: L.LatLng, endPoint: L.LatLng): RouteModel {
        const coordinates = geoData.features[0].geometry.coordinates.map((coord: number[]) =>
            L.latLng(coord[1], coord[0])
        );

        const properties = geoData.features[0].properties;
        const distance = properties.summary?.distance || 0;
        const duration = properties.summary?.duration || 0;

        const id = `route_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

        return new RouteModel(
            id,
            coordinates,
            startPoint,
            endPoint,
            distance,
            duration,
            []
        );
    }

    public static createFallbackRoute(startPoint: L.LatLng, endPoint: L.LatLng): RouteModel {
        const coordinates = [startPoint, endPoint];
        const distance = startPoint.distanceTo(endPoint);
        const duration = distance / 4.17;

        const id = `fallback_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

        return new RouteModel(
            id,
            coordinates,
            startPoint,
            endPoint,
            distance,
            duration,
            []
        );
    }

    public addIntersection(intersection: Intersection): void {
        if (!this.intersections.find(i => i.id === intersection.id)) {
            this.intersections.push(intersection);
        }
    }

    public getIntersectionIds(): string[] {
        return this.intersections.map(i => i.id);
    }

    public isValid(): boolean {
        return this.coordinates.length >= 2 &&
               this.distance > 0 &&
               this.duration > 0 &&
               !!this.startPoint &&
               !!this.endPoint;
    }

    public toJSON(): any {
        return {
            id: this.id,
            coordinates: this.coordinates.map(coord => [coord.lat, coord.lng]),
            startPoint: [this.startPoint.lat, this.startPoint.lng],
            endPoint: [this.endPoint.lat, this.endPoint.lng],
            distance: this.distance,
            duration: this.duration,
            intersections: this.intersections.map(i => ({
                id: i.id,
                location: [i.location.lat, i.location.lng],
                type: i.type,
                trafficDensity: i.trafficDensity
            }))
        };
    }

    public static fromJSON(data: any): RouteModel {
        const coordinates = data.coordinates.map((coord: number[]) => L.latLng(coord[0], coord[1]));
        const startPoint = L.latLng(data.startPoint[0], data.startPoint[1]);
        const endPoint = L.latLng(data.endPoint[0], data.endPoint[1]);

        const intersections = data.intersections?.map((i: any) => ({
            id: i.id,
            location: L.latLng(i.location[0], i.location[1]),
            type: i.type,
            trafficDensity: i.trafficDensity
        })) || [];

        return new RouteModel(
            data.id,
            coordinates,
            startPoint,
            endPoint,
            data.distance,
            data.duration,
            intersections
        );
    }

    public estimatedTravelTime(speedKmh: number = 15): number {
        return (this.distance / 1000) / speedKmh * 3600;
    }

    public getTotalElevationGain(): number {
        return 0;
    }

    public getDifficultyScore(): number {
        const baseScore = Math.min(this.distance / 5000, 1);
        const intersectionScore = Math.min(this.intersections.length / 10, 1) * 0.3;

        return baseScore + intersectionScore;
    }
}