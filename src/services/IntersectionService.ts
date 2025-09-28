import L from 'leaflet';
import { Intersection } from '../types';
import { loadCambridgeIntersections } from '../data/intersectionData';

export class IntersectionService {
    private map: L.Map;
    private intersections: Intersection[] = [];
    private intersectionLayer: L.LayerGroup;

    constructor(map: L.Map) {
        this.map = map;
        this.intersectionLayer = L.layerGroup().addTo(this.map);
        this.initializeCambridgeIntersections();
    }

    private initializeCambridgeIntersections(): void {
        try {
            this.intersections = loadCambridgeIntersections();
            console.log(`📍 Loaded ${this.intersections.length} real Cambridge intersections from official GIS data`);
        } catch (error) {
            console.error('❌ Failed to load Cambridge intersections data:', error);
            console.log('🔄 Falling back to sample intersections');
            this.intersections = this.createFallbackIntersections();
        }
    }

    private createFallbackIntersections(): Intersection[] {
        return [
            {
                id: 'harvard-square',
                location: L.latLng(42.3737, -71.1190),
                type: 'major',
                trafficDensity: 0.8
            },
            {
                id: 'central-square',
                location: L.latLng(42.3648, -71.1048),
                type: 'major',
                trafficDensity: 0.9
            },
            {
                id: 'kendall-square',
                location: L.latLng(42.3625, -71.0867),
                type: 'major',
                trafficDensity: 0.85
            },
            {
                id: 'porter-square',
                location: L.latLng(42.3884, -71.1193),
                type: 'major',
                trafficDensity: 0.7
            },
            {
                id: 'davis-square',
                location: L.latLng(42.3967, -71.1222),
                type: 'major',
                trafficDensity: 0.75
            }
        ];
    }

    public displayIntersections(): void {
        this.intersections.forEach(intersection => {
            const marker = this.createIntersectionMarker(intersection);
            this.intersectionLayer.addLayer(marker);
        });

        console.log('🚦 Intersection overlay displayed');
    }

    private createIntersectionMarker(intersection: Intersection): L.CircleMarker {
        const color = this.getIntersectionColor(intersection);
        const radius = this.getIntersectionRadius(intersection);

        const marker = L.circleMarker(intersection.location, {
            radius: radius,
            fillColor: color,
            color: this.getDarkerColor(color),
            weight: 1,
            opacity: 0.3,
            fillOpacity: 0.15,
            className: 'intersection-marker'
        });

        marker.bindPopup(this.createPopupContent(intersection));

        this.addPulseAnimation(marker);

        return marker;
    }

    private getIntersectionColor(intersection: Intersection): string {
        if (intersection.trafficDensity > 0.8) {
            return '#FF6B6B';
        } else if (intersection.trafficDensity > 0.6) {
            return '#FFD93D';
        } else {
            return '#6BCF7F';
        }
    }

    private getIntersectionRadius(intersection: Intersection): number {
        switch (intersection.type) {
            case 'major': return 8;
            case 'medium': return 6;
            case 'minor': return 4;
            default: return 6;
        }
    }

    private getDarkerColor(color: string): string {
        const colorMap: Record<string, string> = {
            '#FF6B6B': '#E74C3C',
            '#FFD93D': '#F39C12',
            '#6BCF7F': '#27AE60'
        };
        return colorMap[color] || color;
    }

    private createPopupContent(intersection: Intersection): string {
        const dangerLevel = intersection.trafficDensity > 0.8 ? 'High' :
                           intersection.trafficDensity > 0.6 ? 'Medium' : 'Low';

        return `
            <div class="intersection-popup">
                <h4>🚦 Intersection</h4>
                <p><strong>ID:</strong> ${intersection.id}</p>
                <p><strong>Type:</strong> ${intersection.type}</p>
                <p><strong>Danger Level:</strong> ${dangerLevel}</p>
                <p><strong>Traffic Density:</strong> ${(intersection.trafficDensity * 100).toFixed(0)}%</p>
            </div>
        `;
    }

    private addPulseAnimation(marker: L.CircleMarker): void {
        const element = marker.getElement();
        if (element) {
            element.classList.add('pulse-animation');
        }
    }

    public getIntersections(): Intersection[] {
        return [...this.intersections];
    }

    public getIntersectionById(id: string): Intersection | undefined {
        return this.intersections.find(intersection => intersection.id === id);
    }

    public getIntersectionLocation(id: string): L.LatLng | null {
        const intersection = this.getIntersectionById(id);
        return intersection ? intersection.location : null;
    }

    public hideIntersections(): void {
        this.intersectionLayer.clearLayers();
        console.log('🚦 Intersection overlay hidden');
    }

    public toggleIntersections(): void {
        if (this.intersectionLayer.getLayers().length > 0) {
            this.hideIntersections();
        } else {
            this.displayIntersections();
        }
    }
}