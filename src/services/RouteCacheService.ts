import { RouteModel } from '../models/Route';

interface CacheEntry {
    route: any;
    timestamp: number;
    accessCount: number;
    lastAccessed: number;
}

export interface CacheStats {
    totalRoutes: number;
    cacheSize: string;
    oldestRoute: number;
    newestRoute: number;
    totalAccesses: number;
}

export class RouteCacheService {
    private static readonly CACHE_KEY = 'cambridge_routes_cache';
    private static readonly MAX_ROUTES = 100;
    private static readonly CACHE_EXPIRY_DAYS = 7;
    private static readonly STORAGE_SIZE_LIMIT = 5 * 1024 * 1024; // 5MB

    public static saveRoute(route: RouteModel): void {
        try {
            const cache = this.loadCache();
            const cacheEntry: CacheEntry = {
                route: route.toJSON(),
                timestamp: Date.now(),
                accessCount: 0,
                lastAccessed: Date.now()
            };

            cache[route.id] = cacheEntry;

            this.cleanupCache(cache);
            this.saveCache(cache);

            console.log(`💾 Route cached: ${route.id}`);
        } catch (error) {
            console.error('❌ Failed to cache route:', error);
            this.clearExpiredRoutes();
        }
    }

    public static saveRoutes(routes: RouteModel[]): void {
        console.log(`💾 Caching ${routes.length} routes...`);

        const cache = this.loadCache();
        let savedCount = 0;

        routes.forEach(route => {
            try {
                const cacheEntry: CacheEntry = {
                    route: route.toJSON(),
                    timestamp: Date.now(),
                    accessCount: 0,
                    lastAccessed: Date.now()
                };

                cache[route.id] = cacheEntry;
                savedCount++;
            } catch (error) {
                console.warn(`⚠️ Failed to cache route ${route.id}:`, error);
            }
        });

        this.cleanupCache(cache);
        this.saveCache(cache);

        console.log(`✅ Cached ${savedCount}/${routes.length} routes`);
    }

    public static loadRoute(routeId: string): RouteModel | null {
        try {
            const cache = this.loadCache();
            const entry = cache[routeId];

            if (!entry) {
                return null;
            }

            if (this.isExpired(entry)) {
                delete cache[routeId];
                this.saveCache(cache);
                return null;
            }

            entry.accessCount++;
            entry.lastAccessed = Date.now();
            cache[routeId] = entry;
            this.saveCache(cache);

            return RouteModel.fromJSON(entry.route);
        } catch (error) {
            console.error('❌ Failed to load route from cache:', error);
            return null;
        }
    }

    public static loadAllRoutes(): RouteModel[] {
        try {
            const cache = this.loadCache();
            const routes: RouteModel[] = [];

            Object.entries(cache).forEach(([routeId, entry]) => {
                if (this.isExpired(entry)) {
                    delete cache[routeId];
                    return;
                }

                try {
                    const route = RouteModel.fromJSON(entry.route);
                    if (route.isValid()) {
                        entry.accessCount++;
                        entry.lastAccessed = Date.now();
                        routes.push(route);
                    } else {
                        delete cache[routeId];
                    }
                } catch (error) {
                    console.warn(`⚠️ Failed to load route ${routeId}:`, error);
                    delete cache[routeId];
                }
            });

            this.saveCache(cache);
            console.log(`📂 Loaded ${routes.length} routes from cache`);
            return routes;
        } catch (error) {
            console.error('❌ Failed to load routes from cache:', error);
            return [];
        }
    }

    public static getRandomRoutes(count: number): RouteModel[] {
        const allRoutes = this.loadAllRoutes();

        if (allRoutes.length <= count) {
            return allRoutes;
        }

        const shuffled = [...allRoutes].sort(() => Math.random() - 0.5);
        return shuffled.slice(0, count);
    }

    public static clearCache(): void {
        try {
            localStorage.removeItem(this.CACHE_KEY);
            console.log('🗑️ Route cache cleared');
        } catch (error) {
            console.error('❌ Failed to clear cache:', error);
        }
    }

    public static clearExpiredRoutes(): void {
        try {
            const cache = this.loadCache();
            let removedCount = 0;

            Object.entries(cache).forEach(([routeId, entry]) => {
                if (this.isExpired(entry)) {
                    delete cache[routeId];
                    removedCount++;
                }
            });

            this.saveCache(cache);
            console.log(`🧹 Removed ${removedCount} expired routes`);
        } catch (error) {
            console.error('❌ Failed to clear expired routes:', error);
        }
    }

    public static getCacheStats(): CacheStats {
        try {
            const cache = this.loadCache();
            const entries = Object.values(cache);

            if (entries.length === 0) {
                return {
                    totalRoutes: 0,
                    cacheSize: '0 KB',
                    oldestRoute: 0,
                    newestRoute: 0,
                    totalAccesses: 0
                };
            }

            const timestamps = entries.map(e => e.timestamp);
            const totalAccesses = entries.reduce((sum, e) => sum + e.accessCount, 0);

            const cacheString = localStorage.getItem(this.CACHE_KEY) || '';
            const sizeKB = Math.round(new Blob([cacheString]).size / 1024);

            return {
                totalRoutes: entries.length,
                cacheSize: `${sizeKB} KB`,
                oldestRoute: Math.min(...timestamps),
                newestRoute: Math.max(...timestamps),
                totalAccesses
            };
        } catch (error) {
            console.error('❌ Failed to get cache stats:', error);
            return {
                totalRoutes: 0,
                cacheSize: 'Unknown',
                oldestRoute: 0,
                newestRoute: 0,
                totalAccesses: 0
            };
        }
    }

    public static hasEnoughRoutes(requiredCount: number): boolean {
        const stats = this.getCacheStats();
        return stats.totalRoutes >= requiredCount;
    }

    public static needsRefresh(): boolean {
        const stats = this.getCacheStats();

        if (stats.totalRoutes === 0) {
            return true;
        }

        const oldestRouteAge = Date.now() - stats.oldestRoute;
        const maxAge = this.CACHE_EXPIRY_DAYS * 24 * 60 * 60 * 1000;

        return oldestRouteAge > maxAge;
    }

    private static loadCache(): Record<string, CacheEntry> {
        try {
            const cacheString = localStorage.getItem(this.CACHE_KEY);
            if (!cacheString) {
                return {};
            }

            const cache = JSON.parse(cacheString);
            return cache || {};
        } catch (error) {
            console.warn('⚠️ Failed to parse route cache, creating new one');
            return {};
        }
    }

    private static saveCache(cache: Record<string, CacheEntry>): void {
        try {
            const cacheString = JSON.stringify(cache);

            if (cacheString.length > this.STORAGE_SIZE_LIMIT) {
                console.warn('⚠️ Cache size exceeded, performing cleanup');
                this.cleanupCache(cache);
                return this.saveCache(cache);
            }

            localStorage.setItem(this.CACHE_KEY, cacheString);
        } catch (error: any) {
            if (error.name === 'QuotaExceededError') {
                console.warn('💾 Storage quota exceeded, clearing old routes');
                this.cleanupCache(cache, Math.floor(this.MAX_ROUTES / 2));
                this.saveCache(cache);
            } else {
                throw error;
            }
        }
    }

    private static cleanupCache(cache: Record<string, CacheEntry>, maxRoutes: number = this.MAX_ROUTES): void {
        const entries = Object.entries(cache);

        if (entries.length <= maxRoutes) {
            return;
        }

        entries.sort((a, b) => {
            const aExpired = this.isExpired(a[1]);
            const bExpired = this.isExpired(b[1]);

            if (aExpired && !bExpired) return 1;
            if (!aExpired && bExpired) return -1;

            return a[1].lastAccessed - b[1].lastAccessed;
        });

        const toRemove = entries.slice(0, entries.length - maxRoutes);
        toRemove.forEach(([routeId]) => {
            delete cache[routeId];
        });

        console.log(`🧹 Cleaned up ${toRemove.length} routes from cache`);
    }

    private static isExpired(entry: CacheEntry): boolean {
        const maxAge = this.CACHE_EXPIRY_DAYS * 24 * 60 * 60 * 1000;
        return Date.now() - entry.timestamp > maxAge;
    }

    public static exportCache(): string {
        const cache = this.loadCache();
        return JSON.stringify(cache, null, 2);
    }

    public static importCache(cacheData: string): boolean {
        try {
            const cache = JSON.parse(cacheData);
            this.saveCache(cache);
            console.log('📥 Cache imported successfully');
            return true;
        } catch (error) {
            console.error('❌ Failed to import cache:', error);
            return false;
        }
    }
}