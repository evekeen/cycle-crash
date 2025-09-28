import L from 'leaflet';
import { CAMBRIDGE_CONFIG } from '../config/constants';
import { IntersectionService } from '../services/IntersectionService';
import { CyclistRenderer } from './CyclistRenderer';
import { SimulationService } from '../services/SimulationService';
import { CrashAnimation } from './CrashAnimation';
import { IntersectionMonitor } from '../services/IntersectionMonitor';
import { CrashPredictionService } from '../services/CrashPredictionService';

export class MapComponent {
    private map: L.Map | null = null;
    private container: string;
    private intersectionService: IntersectionService | null = null;
    private cyclistRenderer: CyclistRenderer | null = null;
    private simulationService: SimulationService | null = null;
    private crashAnimation: CrashAnimation | null = null;
    private intersectionMonitor: IntersectionMonitor | null = null;
    private crashPredictionService: CrashPredictionService | null = null;

    constructor(containerId: string) {
        this.container = containerId;
    }

    public initialize(): L.Map {
        if (this.map) {
            return this.map;
        }

        const container = document.getElementById(this.container);
        if (!container) {
            throw new Error(`Map container '${this.container}' not found`);
        }

        this.map = L.map(this.container, {
            center: [CAMBRIDGE_CONFIG.center.lat, CAMBRIDGE_CONFIG.center.lng],
            zoom: CAMBRIDGE_CONFIG.zoom.initial,
            minZoom: CAMBRIDGE_CONFIG.zoom.min,
            maxZoom: CAMBRIDGE_CONFIG.zoom.max,
            zoomControl: true,
            scrollWheelZoom: true,
            doubleClickZoom: true,
            dragging: true
        });

        this.setupMapBounds();
        this.setupTileLayer();
        this.setupMapControls();
        this.setupIntersections();
        this.setupCyclistSystem();

        console.log('🗺️ Map initialized, centered on Cambridge, MA');
        return this.map;
    }

    private setupMapBounds(): void {
        if (!this.map) return;

        const bounds = L.latLngBounds(
            L.latLng(CAMBRIDGE_CONFIG.bounds.south, CAMBRIDGE_CONFIG.bounds.west),
            L.latLng(CAMBRIDGE_CONFIG.bounds.north, CAMBRIDGE_CONFIG.bounds.east)
        );

        this.map.setMaxBounds(bounds);
        this.map.on('drag', () => {
            if (!this.map) return;
            this.map.panInsideBounds(bounds, { animate: false });
        });
    }

    private setupTileLayer(): void {
        if (!this.map) return;

        const watercolorTiles = L.tileLayer(
            'https://tiles.stadiamaps.com/tiles/stamen_watercolor/{z}/{x}/{y}.jpg',
            {
                attribution: '&copy; <a href="https://stadiamaps.com/" target="_blank">Stadia Maps</a> &copy; <a href="https://stamen.com/" target="_blank">Stamen Design</a> &copy; <a href="https://openmaptiles.org/" target="_blank">OpenMapTiles</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
                maxZoom: 18,
                minZoom: 10
            }
        );

        const positronTiles = L.tileLayer(
            'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
            {
                attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
                subdomains: 'abcd',
                maxZoom: 20
            }
        );

        const tileLayers = {
            'Cartoon Style': watercolorTiles,
            'Clean Style': positronTiles
        };

        watercolorTiles.addTo(this.map);

        L.control.layers(tileLayers).addTo(this.map);

        console.log('🎨 Cartoon-style tile layer configured');
    }

    private setupMapControls(): void {
        if (!this.map) return;

        this.map.removeControl(this.map.zoomControl);

        const customZoomControl = L.control.zoom({
            position: 'bottomright',
            zoomInTitle: 'Zoom in to see more detail',
            zoomOutTitle: 'Zoom out for wider view'
        });

        customZoomControl.addTo(this.map);

        this.map.on('zoomstart', () => {
            console.log('🔍 Zoom animation starting...');
        });

        this.map.on('zoomend', () => {
            const currentZoom = this.map?.getZoom() || 0;
            console.log(`🔍 Zoom level: ${currentZoom}`);

            if (currentZoom < 12) {
                console.log('📍 City-wide view');
            } else if (currentZoom > 15) {
                console.log('🏘️ Street-level view');
            }
        });

        this.map.on('movestart', () => {
            console.log('🗺️ Map panning...');
        });

        this.map.on('moveend', () => {
            const center = this.map?.getCenter();
            if (center) {
                console.log(`📍 Map centered at: ${center.lat.toFixed(4)}, ${center.lng.toFixed(4)}`);
            }
        });

        console.log('🎮 Enhanced map controls configured');
    }

    private setupIntersections(): void {
        if (!this.map) return;

        this.intersectionService = new IntersectionService(this.map);
        this.intersectionService.displayIntersections();

        console.log('🚦 Intersection overlay configured');
    }

    private setupCyclistSystem(): void {
        if (!this.map) return;

        this.cyclistRenderer = new CyclistRenderer(this.map);
        this.crashAnimation = new CrashAnimation(this.map);
        this.crashPredictionService = new CrashPredictionService();

        if (this.intersectionService) {
            const intersections = this.intersectionService.getIntersections();
            this.intersectionMonitor = new IntersectionMonitor(intersections);
        }

        this.simulationService = new SimulationService(this.cyclistRenderer);

        this.crashAnimation.updateCrashStyles();

        console.log('🚴‍♂️ Cyclist simulation system initialized');
        console.log('💥 Crash prediction and animation system initialized');
    }

    public getIntersectionService(): IntersectionService | null {
        return this.intersectionService;
    }

    public getSimulationService(): SimulationService | null {
        return this.simulationService;
    }

    public getCyclistRenderer(): CyclistRenderer | null {
        return this.cyclistRenderer;
    }

    public getCrashAnimation(): CrashAnimation | null {
        return this.crashAnimation;
    }

    public getIntersectionMonitor(): IntersectionMonitor | null {
        return this.intersectionMonitor;
    }

    public getCrashPredictionService(): CrashPredictionService | null {
        return this.crashPredictionService;
    }

    public getMap(): L.Map | null {
        return this.map;
    }

    public isWithinBounds(lat: number, lng: number): boolean {
        const bounds = CAMBRIDGE_CONFIG.bounds;
        return lat >= bounds.south &&
               lat <= bounds.north &&
               lng >= bounds.west &&
               lng <= bounds.east;
    }

    public destroy(): void {
        if (this.simulationService) {
            this.simulationService.destroy();
            this.simulationService = null;
        }

        if (this.crashPredictionService) {
            this.crashPredictionService.destroy();
            this.crashPredictionService = null;
        }

        if (this.intersectionMonitor) {
            this.intersectionMonitor.destroy();
            this.intersectionMonitor = null;
        }

        if (this.crashAnimation) {
            this.crashAnimation.destroy();
            this.crashAnimation = null;
        }

        if (this.cyclistRenderer) {
            this.cyclistRenderer.destroy();
            this.cyclistRenderer = null;
        }

        if (this.map) {
            this.map.remove();
            this.map = null;
        }
    }
}