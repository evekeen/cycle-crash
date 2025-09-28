import L from 'leaflet';
import { CAMBRIDGE_CONFIG } from '../config/constants';
import { MapBounds } from '../types';

export class MapUtils {
    static getCambridgeBounds(): MapBounds {
        return CAMBRIDGE_CONFIG.bounds;
    }

    static isWithinCambridgeBounds(lat: number, lng: number): boolean {
        const bounds = CAMBRIDGE_CONFIG.bounds;
        return lat >= bounds.south &&
               lat <= bounds.north &&
               lng >= bounds.west &&
               lng <= bounds.east;
    }

    static getRandomPointInBounds(bounds?: MapBounds): L.LatLng {
        const targetBounds = bounds || CAMBRIDGE_CONFIG.bounds;

        const lat = Math.random() * (targetBounds.north - targetBounds.south) + targetBounds.south;
        const lng = Math.random() * (targetBounds.east - targetBounds.west) + targetBounds.west;

        return L.latLng(lat, lng);
    }

    static getRandomPointInCambridge(): L.LatLng {
        return this.getRandomPointInBounds();
    }

    static calculateDistance(point1: L.LatLng, point2: L.LatLng): number {
        const earthRadius = 6371000;

        const lat1Rad = this.degreesToRadians(point1.lat);
        const lat2Rad = this.degreesToRadians(point2.lat);
        const deltaLatRad = this.degreesToRadians(point2.lat - point1.lat);
        const deltaLngRad = this.degreesToRadians(point2.lng - point1.lng);

        const a = Math.sin(deltaLatRad / 2) * Math.sin(deltaLatRad / 2) +
                  Math.cos(lat1Rad) * Math.cos(lat2Rad) *
                  Math.sin(deltaLngRad / 2) * Math.sin(deltaLngRad / 2);

        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

        return earthRadius * c;
    }

    static calculateBearing(from: L.LatLng, to: L.LatLng): number {
        const lat1Rad = this.degreesToRadians(from.lat);
        const lat2Rad = this.degreesToRadians(to.lat);
        const deltaLngRad = this.degreesToRadians(to.lng - from.lng);

        const y = Math.sin(deltaLngRad) * Math.cos(lat2Rad);
        const x = Math.cos(lat1Rad) * Math.sin(lat2Rad) -
                  Math.sin(lat1Rad) * Math.cos(lat2Rad) * Math.cos(deltaLngRad);

        const bearingRad = Math.atan2(y, x);
        const bearingDeg = this.radiansToDegrees(bearingRad);

        return (bearingDeg + 360) % 360;
    }

    static interpolatePosition(start: L.LatLng, end: L.LatLng, progress: number): L.LatLng {
        const clampedProgress = Math.max(0, Math.min(1, progress));

        const lat = start.lat + (end.lat - start.lat) * clampedProgress;
        const lng = start.lng + (end.lng - start.lng) * clampedProgress;

        return L.latLng(lat, lng);
    }

    static interpolateAlongPath(path: L.LatLng[], progress: number): L.LatLng {
        if (path.length === 0) {
            throw new Error('Path cannot be empty');
        }

        if (path.length === 1) {
            return path[0];
        }

        const clampedProgress = Math.max(0, Math.min(1, progress));

        if (clampedProgress === 0) return path[0];
        if (clampedProgress === 1) return path[path.length - 1];

        const totalDistance = this.calculatePathLength(path);
        const targetDistance = totalDistance * clampedProgress;

        let accumulatedDistance = 0;

        for (let i = 0; i < path.length - 1; i++) {
            const segmentDistance = this.calculateDistance(path[i], path[i + 1]);

            if (accumulatedDistance + segmentDistance >= targetDistance) {
                const segmentProgress = (targetDistance - accumulatedDistance) / segmentDistance;
                return this.interpolatePosition(path[i], path[i + 1], segmentProgress);
            }

            accumulatedDistance += segmentDistance;
        }

        return path[path.length - 1];
    }

    static calculatePathLength(path: L.LatLng[]): number {
        let totalDistance = 0;

        for (let i = 0; i < path.length - 1; i++) {
            totalDistance += this.calculateDistance(path[i], path[i + 1]);
        }

        return totalDistance;
    }

    static latLngToPixel(map: L.Map, latLng: L.LatLng): L.Point {
        return map.latLngToContainerPoint(latLng);
    }

    static pixelToLatLng(map: L.Map, pixel: L.Point): L.LatLng {
        return map.containerPointToLatLng(pixel);
    }

    static formatCoordinates(latLng: L.LatLng, precision: number = 4): string {
        return `${latLng.lat.toFixed(precision)}, ${latLng.lng.toFixed(precision)}`;
    }

    static formatDistance(distanceInMeters: number): string {
        if (distanceInMeters < 1000) {
            return `${Math.round(distanceInMeters)}m`;
        } else {
            return `${(distanceInMeters / 1000).toFixed(1)}km`;
        }
    }

    static getMapBoundsFromPoints(points: L.LatLng[]): L.LatLngBounds {
        if (points.length === 0) {
            throw new Error('Points array cannot be empty');
        }

        let minLat = points[0].lat;
        let maxLat = points[0].lat;
        let minLng = points[0].lng;
        let maxLng = points[0].lng;

        points.forEach(point => {
            minLat = Math.min(minLat, point.lat);
            maxLat = Math.max(maxLat, point.lat);
            minLng = Math.min(minLng, point.lng);
            maxLng = Math.max(maxLng, point.lng);
        });

        return L.latLngBounds(
            L.latLng(minLat, minLng),
            L.latLng(maxLat, maxLng)
        );
    }

    static expandBounds(bounds: L.LatLngBounds, factor: number = 0.1): L.LatLngBounds {
        const deltaLat = (bounds.getNorth() - bounds.getSouth()) * factor / 2;
        const deltaLng = (bounds.getEast() - bounds.getWest()) * factor / 2;

        return L.latLngBounds(
            L.latLng(bounds.getSouth() - deltaLat, bounds.getWest() - deltaLng),
            L.latLng(bounds.getNorth() + deltaLat, bounds.getEast() + deltaLng)
        );
    }

    private static degreesToRadians(degrees: number): number {
        return degrees * Math.PI / 180;
    }

    private static radiansToDegrees(radians: number): number {
        return radians * 180 / Math.PI;
    }

    static isValidCoordinate(lat: number, lng: number): boolean {
        return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
    }

    static clampToBounds(latLng: L.LatLng, bounds: MapBounds): L.LatLng {
        const clampedLat = Math.max(bounds.south, Math.min(bounds.north, latLng.lat));
        const clampedLng = Math.max(bounds.west, Math.min(bounds.east, latLng.lng));

        return L.latLng(clampedLat, clampedLng);
    }
}