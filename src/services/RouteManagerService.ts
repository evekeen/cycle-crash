import { RouteGenerator } from './RouteGenerator';
import { RouteCacheService } from './RouteCacheService';
import { IntersectionService } from './IntersectionService';
import { RouteModel } from '../models/Route';
import { MapUtils } from '../utils/MapUtils';

export class RouteManagerService {
    private static readonly MASTER_ROUTE_CACHE_SIZE = 40;
    private routeGenerator: RouteGenerator;
    private intersectionService: IntersectionService;
    private currentRoutes: RouteModel[] = [];
    private isGenerating: boolean = false;

    constructor(apiKey: string, intersectionService: IntersectionService) {
        this.intersectionService = intersectionService;
        this.routeGenerator = new RouteGenerator(apiKey, intersectionService);
    }

    public async generateRoutes(count: number, forceRefresh: boolean = false): Promise<RouteModel[]> {
        if (this.isGenerating) {
            console.log('⏳ Route generation already in progress');
            return this.currentRoutes;
        }

        try {
            this.isGenerating = true;
            this.dispatchEvent('generation-started', { count });

            console.log(`🔍 Checking master cache (forceRefresh: ${forceRefresh})`);
            if (!forceRefresh && RouteCacheService.hasMasterRouteCache()) {
                console.log('📂 Loading routes from master cache');
                this.currentRoutes = RouteCacheService.getRandomRoutes(count);
                this.addIntersectionData();
                console.log(`✅ Loaded ${this.currentRoutes.length} routes from cache for ${count} cyclists`);
                this.dispatchEvent('generation-completed', { routes: this.currentRoutes, fromCache: true });
                return this.currentRoutes;
            }

            console.log(`🔄 Generating ${RouteManagerService.MASTER_ROUTE_CACHE_SIZE} master routes...`);
            this.dispatchEvent('generation-progress', { progress: 0, total: RouteManagerService.MASTER_ROUTE_CACHE_SIZE });

            this.currentRoutes = [];

            const routes = await this.routeGenerator.generateMultipleRoutes(RouteManagerService.MASTER_ROUTE_CACHE_SIZE);
            const validRoutes = routes.filter(route => this.routeGenerator.validateRoute(route));

            console.log(`✅ Generated ${validRoutes.length}/${RouteManagerService.MASTER_ROUTE_CACHE_SIZE} valid master routes`);

            const routesToCache = validRoutes.slice(0, RouteManagerService.MASTER_ROUTE_CACHE_SIZE);
            RouteCacheService.saveMasterRoutes(routesToCache);

            this.currentRoutes = RouteCacheService.getRandomRoutes(count);
            this.addIntersectionData();

            this.dispatchEvent('generation-completed', { routes: this.currentRoutes, fromCache: false });
            return this.currentRoutes;

        } catch (error) {
            console.error('❌ Route generation failed:', error);
            this.dispatchEvent('generation-error', { error });

            const fallbackRoutes = this.generateFallbackRoutes(count);
            this.currentRoutes = fallbackRoutes;
            return fallbackRoutes;

        } finally {
            this.isGenerating = false;
            this.dispatchEvent('generation-finished');
        }
    }

    public async regenerateRoutes(count: number): Promise<RouteModel[]> {
        console.log('🔄 Regenerating routes...');

        RouteCacheService.clearCache();

        return await this.generateRoutes(count, true);
    }

    public async expandMasterCache(): Promise<void> {
        if (this.isGenerating) {
            console.log('⏳ Route generation already in progress');
            return;
        }

        try {
            this.isGenerating = true;
            const existingRoutes = RouteCacheService.loadMasterRoutes();
            const routesToGenerate = 20; // Generate 20 additional routes

            console.log(`🔄 Expanding cache: ${existingRoutes.length} existing routes, generating ${routesToGenerate} new routes...`);
            this.dispatchEvent('generation-started', { count: routesToGenerate });

            const newRoutes = await this.routeGenerator.generateMultipleRoutes(routesToGenerate);
            const validNewRoutes = newRoutes.filter(route => this.routeGenerator.validateRoute(route));

            console.log(`✅ Generated ${validNewRoutes.length}/${routesToGenerate} valid new routes`);

            // Append to existing cache instead of replacing
            RouteCacheService.appendToMasterRoutes(validNewRoutes);

            const totalRoutes = existingRoutes.length + validNewRoutes.length;
            console.log(`🎉 Cache expanded! Total routes: ${totalRoutes}`);

            this.dispatchEvent('generation-completed', { routes: validNewRoutes, fromCache: false });

        } catch (error: any) {
            console.error('❌ Failed to expand master cache:', error);
            this.dispatchEvent('generation-error', { error: error.message });
        } finally {
            this.isGenerating = false;
            this.dispatchEvent('generation-finished');
        }
    }

    public getCurrentRoutes(): RouteModel[] {
        return [...this.currentRoutes];
    }

    public getRouteById(id: string): RouteModel | undefined {
        return this.currentRoutes.find(route => route.id === id);
    }

    public addRoute(route: RouteModel): void {
        if (this.routeGenerator.validateRoute(route)) {
            this.currentRoutes.push(route);
            RouteCacheService.saveRoute(route);
            this.addIntersectionDataToRoute(route);
            console.log(`➕ Route added: ${route.id}`);
        }
    }

    public removeRoute(routeId: string): boolean {
        const index = this.currentRoutes.findIndex(route => route.id === routeId);
        if (index !== -1) {
            this.currentRoutes.splice(index, 1);
            console.log(`➖ Route removed: ${routeId}`);
            return true;
        }
        return false;
    }

    private addIntersectionData(): void {

        this.currentRoutes.forEach(route => {
            this.addIntersectionDataToRoute(route);
        });
    }

    private addIntersectionDataToRoute(route: RouteModel): void {

        const intersections = this.intersectionService.getIntersections();

        intersections.forEach(intersection => {
            const isOnRoute = route.coordinates.some(coord => {
                const distance = MapUtils.calculateDistance(coord, intersection.location);
                return distance < 100; // Within 100 meters
            });

            if (isOnRoute) {
                route.addIntersection(intersection);
            }
        });
    }

    private generateFallbackRoutes(count: number): RouteModel[] {
        console.log(`🆘 Generating ${count} fallback routes`);
        const routes: RouteModel[] = [];

        for (let i = 0; i < count; i++) {
            const start = this.routeGenerator.generateRandomStart();
            const end = this.routeGenerator.generateRandomEnd(start);
            const route = RouteModel.createFallbackRoute(start, end);
            routes.push(route);
        }

        return routes;
    }

    public getCacheStats() {
        return RouteCacheService.getCacheStats();
    }

    public clearCache(): void {
        RouteCacheService.clearCache();
        this.currentRoutes = [];
        console.log('🗑️ Cache cleared and routes reset');
    }

    public getApiStatus() {
        return this.routeGenerator.getApiStatus();
    }


    public isGenerationInProgress(): boolean {
        return this.isGenerating;
    }

    public async generateRouteVariants(baseRouteId: string, count: number = 3): Promise<RouteModel[]> {
        const baseRoute = this.getRouteById(baseRouteId);
        if (!baseRoute) {
            throw new Error(`Route ${baseRouteId} not found`);
        }

        const variants = await this.routeGenerator.generateRouteVariants(baseRoute, count);
        const validVariants = variants.filter(route => this.routeGenerator.validateRoute(route));

        validVariants.forEach(variant => {
            this.addIntersectionDataToRoute(variant);
        });

        RouteCacheService.saveRoutes(validVariants);

        return validVariants;
    }

    public getRoutesByDistance(minDistance: number, maxDistance: number): RouteModel[] {
        return this.currentRoutes.filter(route =>
            route.distance >= minDistance && route.distance <= maxDistance
        );
    }

    public getRoutesByDuration(minDuration: number, maxDuration: number): RouteModel[] {
        return this.currentRoutes.filter(route =>
            route.duration >= minDuration && route.duration <= maxDuration
        );
    }

    private dispatchEvent(eventType: string, data?: any): void {
        const event = new CustomEvent(`route-manager-${eventType}`, {
            detail: data
        });
        window.dispatchEvent(event);
    }

    public static addEventListener(eventType: string, callback: (event: CustomEvent) => void): void {
        window.addEventListener(`route-manager-${eventType}`, callback as EventListener);
    }

    public static removeEventListener(eventType: string, callback: (event: CustomEvent) => void): void {
        window.removeEventListener(`route-manager-${eventType}`, callback as EventListener);
    }
}