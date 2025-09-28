import L from 'leaflet';
import Openrouteservice from 'openrouteservice-js';
import { RouteModel } from '../models/Route';
import { MapUtils } from '../utils/MapUtils';
import { CAMBRIDGE_CONFIG } from '../config/constants';
import { RouteGenerationOptions } from '../types';
import { ErrorHandlingService, APIErrorType } from './ErrorHandlingService';

export class RouteGenerator {
    private orsClient: any;
    private apiKey: string;
    private isOnline: boolean = true;

    constructor(apiKey?: string) {
        this.apiKey = apiKey || this.getDefaultApiKey();

        this.orsClient = new Openrouteservice.Directions({
            api_key: this.apiKey
        });

        if (this.apiKey.startsWith('eyJ')) {
            console.log('🗝️ Using provided API key for OpenRouteService');
        } else {
            console.warn('⚠️ Using fallback API key - may have limited requests');
        }
    }

    private getDefaultApiKey(): string {
        return localStorage.getItem('ors_api_key') || 'eyJvcmciOiI1YjNjZTM1OTc4NTExMTAwMDFjZjYyNDgiLCJpZCI6IjFkYzhiYWY1YjI4MDQ5OTdiMTEyZTQ4NTQwNjI5ZjFkIiwiaCI6Im11cm11cjY0In0=';
    }

    public setApiKey(apiKey: string): void {
        this.apiKey = apiKey;
        localStorage.setItem('ors_api_key', apiKey);

        this.orsClient = new Openrouteservice.Directions({
            api_key: this.apiKey
        });
    }

    public async generateRoute(
        startPoint?: L.LatLng,
        endPoint?: L.LatLng,
        options?: RouteGenerationOptions
    ): Promise<RouteModel> {
        const start = startPoint || this.generateRandomStart();
        const end = endPoint || this.generateRandomEnd(start);

        console.log(`🗺️ Generating route from ${MapUtils.formatCoordinates(start)} to ${MapUtils.formatCoordinates(end)}`);

        if (!this.isOnline) {
            console.log('📱 Offline mode - using fallback route');
            return RouteModel.createFallbackRoute(start, end);
        }

        const operationId = `route_${start.lat}_${start.lng}_to_${end.lat}_${end.lng}`;

        try {
            const routeData = await ErrorHandlingService.executeWithRetry(
                () => this.requestRoute(start, end, options),
                operationId,
                {
                    maxRetries: 3,
                    baseDelay: 2000,
                    maxDelay: 16000
                }
            );

            const route = RouteModel.fromGeoJSON(routeData, start, end);

            if (!route.isValid()) {
                console.warn('⚠️ Invalid route generated, using fallback');
                return RouteModel.createFallbackRoute(start, end);
            }

            console.log(`✅ Route generated: ${MapUtils.formatDistance(route.distance)}, ${Math.round(route.duration / 60)}min`);
            return route;

        } catch (apiError: any) {
            console.error('❌ Route generation failed after retries:', apiError);

            if (apiError.type === APIErrorType.RATE_LIMIT || apiError.type === APIErrorType.QUOTA_EXCEEDED) {
                this.isOnline = false;
                console.log('🚫 API limit reached - switching to offline mode');
            }

            if (apiError.type === APIErrorType.AUTHENTICATION) {
                console.error('🔑 API authentication failed - check API key');
                this.isOnline = false;
            }

            return RouteModel.createFallbackRoute(start, end);
        }
    }

    private async requestRoute(
        start: L.LatLng,
        end: L.LatLng,
        options?: RouteGenerationOptions
    ): Promise<any> {
        const profile = options?.profile || 'cycling-regular';

        const requestOptions = {
            coordinates: [[start.lng, start.lat], [end.lng, end.lat]],
            profile: profile,
            format: 'geojson',
            options: {
                avoid_features: options?.avoidHighways ? ['highways'] : [],
                avoid_borders: 'controlled'
            },
            extra_info: ['surface', 'steepness'],
            geometry_simplify: true
        };

        return new Promise((resolve, reject) => {
            this.orsClient.calculate(requestOptions)
                .then((response: any) => {
                    if (response.features && response.features.length > 0) {
                        resolve(response);
                    } else {
                        reject(new Error('No route found'));
                    }
                })
                .catch((error: any) => {
                    reject(error);
                });
        });
    }

    public generateRandomStart(): L.LatLng {
        return MapUtils.getRandomPointInCambridge();
    }

    public generateRandomEnd(startPoint: L.LatLng): L.LatLng {
        let endPoint: L.LatLng;
        let attempts = 0;
        const maxAttempts = 10;

        do {
            endPoint = MapUtils.getRandomPointInCambridge();
            attempts++;
        } while (
            attempts < maxAttempts &&
            MapUtils.calculateDistance(startPoint, endPoint) < 1000
        );

        return endPoint;
    }

    public async generateMultipleRoutes(count: number): Promise<RouteModel[]> {
        const routes: RouteModel[] = [];
        const batchSize = this.isOnline ? 3 : 10; // Smaller batches when using API

        console.log(`🔄 Generating ${count} routes...`);

        for (let i = 0; i < count; i += batchSize) {
            const batchCount = Math.min(batchSize, count - i);
            const batchPromises = [];

            for (let j = 0; j < batchCount; j++) {
                batchPromises.push(this.generateRoute());
            }

            try {
                // Use allSettled to handle individual route failures gracefully
                const batchResults = await Promise.allSettled(batchPromises);

                batchResults.forEach((result, index) => {
                    if (result.status === 'fulfilled') {
                        routes.push(result.value);
                    } else {
                        console.warn(`⚠️ Route ${i + index + 1} failed:`, result.reason);
                        // Create fallback route
                        const start = this.generateRandomStart();
                        const end = this.generateRandomEnd(start);
                        routes.push(RouteModel.createFallbackRoute(start, end));
                    }
                });

                console.log(`📊 Generated ${routes.length}/${count} routes`);

                // Add delay between batches to respect rate limits
                if (i + batchSize < count && this.isOnline) {
                    const delay = this.isOnline ? 2000 : 100;
                    await this.delay(delay);
                }

            } catch (error) {
                console.error('❌ Batch route generation failed:', error);

                // Generate fallback routes for remaining batch
                for (let j = 0; j < batchCount; j++) {
                    const start = this.generateRandomStart();
                    const end = this.generateRandomEnd(start);
                    routes.push(RouteModel.createFallbackRoute(start, end));
                }
            }
        }

        console.log(`✅ Route generation complete: ${routes.length} routes (${routes.filter(r => r.id.startsWith('route_')).length} from API, ${routes.filter(r => r.id.startsWith('fallback_')).length} fallback)`);
        return routes;
    }

    private delay(ms: number): Promise<void> {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    public validateRoute(route: RouteModel): boolean {
        if (!route.isValid()) {
            return false;
        }

        const allPointsInBounds = route.coordinates.every(point =>
            MapUtils.isWithinCambridgeBounds(point.lat, point.lng)
        );

        if (!allPointsInBounds) {
            console.warn('⚠️ Route contains points outside Cambridge bounds');
            return false;
        }

        if (route.distance > 20000) {
            console.warn('⚠️ Route is too long (>20km)');
            return false;
        }

        if (route.coordinates.length < 2) {
            console.warn('⚠️ Route has insufficient coordinate points');
            return false;
        }

        return true;
    }

    public getApiStatus(): { online: boolean; apiKey: string; hasCustomKey: boolean } {
        return {
            online: this.isOnline,
            apiKey: this.apiKey === 'demo' ? 'demo' : 'custom',
            hasCustomKey: this.apiKey !== 'demo'
        };
    }

    public resetConnection(): void {
        this.isOnline = true;
        console.log('🔄 API connection reset');
    }

    public generateRouteVariants(baseRoute: RouteModel, count: number = 3): Promise<RouteModel[]> {
        const variants: Promise<RouteModel>[] = [];

        for (let i = 0; i < count; i++) {
            const startVariant = this.addLocationVariance(baseRoute.startPoint, 500);
            const endVariant = this.addLocationVariance(baseRoute.endPoint, 500);

            variants.push(this.generateRoute(startVariant, endVariant));
        }

        return Promise.all(variants);
    }

    private addLocationVariance(point: L.LatLng, radiusMeters: number): L.LatLng {
        const earthRadius = 6371000;
        const dLat = (radiusMeters * (Math.random() - 0.5) * 2) / earthRadius * (180 / Math.PI);
        const dLng = (radiusMeters * (Math.random() - 0.5) * 2) / (earthRadius * Math.cos(point.lat * Math.PI / 180)) * (180 / Math.PI);

        const newLat = point.lat + dLat;
        const newLng = point.lng + dLng;

        return MapUtils.clampToBounds(L.latLng(newLat, newLng), CAMBRIDGE_CONFIG.bounds);
    }
}