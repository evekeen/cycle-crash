import L from 'leaflet';
import { Intersection } from '../types';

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
        this.intersections = [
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
            },
            {
                id: 'mass-ave-harvard',
                location: L.latLng(42.3736, -71.1202),
                type: 'medium',
                trafficDensity: 0.6
            },
            {
                id: 'mass-ave-central',
                location: L.latLng(42.3656, -71.1040),
                type: 'medium',
                trafficDensity: 0.65
            },
            {
                id: 'broadway-kendall',
                location: L.latLng(42.3615, -71.0855),
                type: 'medium',
                trafficDensity: 0.7
            },
            {
                id: 'cambridge-st-lechmere',
                location: L.latLng(42.3707, -71.0761),
                type: 'medium',
                trafficDensity: 0.6
            },
            {
                id: 'memorial-drive-river',
                location: L.latLng(42.3612, -71.1167),
                type: 'minor',
                trafficDensity: 0.4
            }
        ];

        console.log(`📍 Initialized ${this.intersections.length} Cambridge intersections`);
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
            weight: 3,
            opacity: 0.8,
            fillOpacity: 0.6,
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
            case 'major': return 12;
            case 'medium': return 8;
            case 'minor': return 6;
            default: return 8;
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