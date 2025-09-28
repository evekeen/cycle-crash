import L from 'leaflet';
import { Cyclist, CyclistStatus } from '../models/Cyclist';

interface CyclistMarker {
    cyclist: Cyclist;
    marker: L.CircleMarker;
    isVisible: boolean;
}

export class CyclistRenderer {
    private map: L.Map;
    private cyclistMarkers: Map<string, CyclistMarker> = new Map();
    private layerGroup: L.LayerGroup;

    private static readonly MARKER_STYLES = {
        waiting: { color: '#808080', fillColor: '#808080', fillOpacity: 0.6, radius: 4 },
        moving: { color: '#007bff', fillColor: '#007bff', fillOpacity: 0.8, radius: 5 },
        crashed: { color: '#dc3545', fillColor: '#dc3545', fillOpacity: 1.0, radius: 6 },
        completed: { color: '#28a745', fillColor: '#28a745', fillOpacity: 0.4, radius: 3 }
    };

    constructor(map: L.Map) {
        this.map = map;
        this.layerGroup = L.layerGroup().addTo(this.map);
    }

    public addCyclist(cyclist: Cyclist): void {
        if (this.cyclistMarkers.has(cyclist.id)) {
            console.warn(`⚠️ Cyclist ${cyclist.id} already exists in renderer`);
            return;
        }

        const marker = this.createCyclistMarker(cyclist);
        const cyclistMarker: CyclistMarker = {
            cyclist,
            marker,
            isVisible: true
        };

        this.cyclistMarkers.set(cyclist.id, cyclistMarker);
        this.layerGroup.addLayer(marker);

        console.log(`👤 Added cyclist ${cyclist.id} to renderer`);
    }

    public removeCyclist(cyclistId: string): void {
        const cyclistMarker = this.cyclistMarkers.get(cyclistId);
        if (!cyclistMarker) {
            return;
        }

        this.layerGroup.removeLayer(cyclistMarker.marker);
        this.cyclistMarkers.delete(cyclistId);

        console.log(`👤 Removed cyclist ${cyclistId} from renderer`);
    }

    public updateCyclist(cyclist: Cyclist): void {
        const cyclistMarker = this.cyclistMarkers.get(cyclist.id);
        if (!cyclistMarker) {
            console.warn(`⚠️ Cyclist ${cyclist.id} not found in renderer`);
            return;
        }

        this.updateCyclistPosition(cyclistMarker, cyclist);
        this.updateCyclistStyle(cyclistMarker, cyclist);
    }

    private updateCyclistPosition(cyclistMarker: CyclistMarker, cyclist: Cyclist): void {
        const newPosition = cyclist.position;
        const currentPosition = cyclistMarker.marker.getLatLng();

        if (!currentPosition.equals(newPosition, 0.00001)) {
            cyclistMarker.marker.setLatLng(newPosition);
        }
    }

    private updateCyclistStyle(cyclistMarker: CyclistMarker, cyclist: Cyclist): void {
        const style = CyclistRenderer.MARKER_STYLES[cyclist.status];
        cyclistMarker.marker.setStyle(style);

        if (cyclist.status === 'waiting') {
            this.hideCyclist(cyclistMarker);
        } else {
            this.showCyclist(cyclistMarker);
        }
    }

    private hideCyclist(cyclistMarker: CyclistMarker): void {
        if (cyclistMarker.isVisible) {
            this.layerGroup.removeLayer(cyclistMarker.marker);
            cyclistMarker.isVisible = false;
        }
    }

    private showCyclist(cyclistMarker: CyclistMarker): void {
        if (!cyclistMarker.isVisible) {
            this.layerGroup.addLayer(cyclistMarker.marker);
            cyclistMarker.isVisible = true;
        }
    }

    private createCyclistMarker(cyclist: Cyclist): L.CircleMarker {
        const style = CyclistRenderer.MARKER_STYLES[cyclist.status];

        const marker = L.circleMarker(cyclist.position, {
            ...style,
            weight: 2,
            opacity: 1.0
        });

        marker.bindTooltip(`Cyclist ${cyclist.id.split('_')[1]}`, {
            permanent: false,
            direction: 'top',
            offset: [0, -10],
            className: 'cyclist-tooltip'
        });

        marker.on('click', () => {
            this.onCyclistClick(cyclist);
        });

        return marker;
    }

    private onCyclistClick(cyclist: Cyclist): void {
        const state = cyclist.getState();
        const info = [
            `ID: ${cyclist.id.split('_')[1]}`,
            `Status: ${state.status}`,
            `Progress: ${(state.progress * 100).toFixed(1)}%`,
            `Speed: ${state.speed.toFixed(1)} m/s`
        ].join('\n');

        console.log(`👤 Cyclist clicked:`, info);

        L.popup()
            .setLatLng(cyclist.position)
            .setContent(`
                <div class="cyclist-popup">
                    <h4>Cyclist ${cyclist.id.split('_')[1]}</h4>
                    <p><strong>Status:</strong> ${state.status}</p>
                    <p><strong>Progress:</strong> ${(state.progress * 100).toFixed(1)}%</p>
                    <p><strong>Speed:</strong> ${state.speed.toFixed(1)} m/s</p>
                    <p><strong>Route:</strong> ${state.route.id}</p>
                </div>
            `)
            .openOn(this.map);
    }

    public updateAll(cyclists: Cyclist[]): void {
        cyclists.forEach(cyclist => {
            this.updateCyclist(cyclist);
        });

        this.removeCompletedCyclists(cyclists);
    }

    private removeCompletedCyclists(activeCyclists: Cyclist[]): void {
        const activeCyclistIds = new Set(activeCyclists.map(c => c.id));

        for (const [cyclistId, cyclistMarker] of this.cyclistMarkers) {
            if (!activeCyclistIds.has(cyclistId)) {
                const cyclist = cyclistMarker.cyclist;
                if (cyclist.status === 'completed') {
                    setTimeout(() => {
                        this.removeCyclist(cyclistId);
                    }, 2000);
                } else if (cyclist.status === 'crashed') {
                    setTimeout(() => {
                        this.removeCyclist(cyclistId);
                    }, 5000);
                }
            }
        }
    }

    public clear(): void {
        this.layerGroup.clearLayers();
        this.cyclistMarkers.clear();
        console.log('🧹 Cleared all cyclists from renderer');
    }

    public getCyclistCount(): { total: number; byStatus: Record<CyclistStatus, number> } {
        const byStatus: Record<CyclistStatus, number> = {
            waiting: 0,
            moving: 0,
            crashed: 0,
            completed: 0
        };

        let total = 0;

        for (const cyclistMarker of this.cyclistMarkers.values()) {
            const status = cyclistMarker.cyclist.status;
            byStatus[status]++;
            total++;
        }

        return { total, byStatus };
    }

    public highlightCyclist(cyclistId: string, highlight: boolean): void {
        const cyclistMarker = this.cyclistMarkers.get(cyclistId);
        if (!cyclistMarker) {
            return;
        }

        const marker = cyclistMarker.marker;
        if (highlight) {
            marker.setStyle({
                ...marker.options,
                weight: 4,
                color: '#ffff00',
                fillOpacity: 1.0
            });
        } else {
            const style = CyclistRenderer.MARKER_STYLES[cyclistMarker.cyclist.status];
            marker.setStyle(style);
        }
    }

    public focusOnCyclist(cyclistId: string): void {
        const cyclistMarker = this.cyclistMarkers.get(cyclistId);
        if (!cyclistMarker) {
            return;
        }

        const position = cyclistMarker.cyclist.position;
        this.map.setView(position, Math.max(this.map.getZoom(), 16), {
            animate: true,
            duration: 1
        });

        this.highlightCyclist(cyclistId, true);
        setTimeout(() => {
            this.highlightCyclist(cyclistId, false);
        }, 3000);
    }

    public getVisibleCyclists(): Cyclist[] {
        const visibleCyclists: Cyclist[] = [];

        for (const cyclistMarker of this.cyclistMarkers.values()) {
            if (cyclistMarker.isVisible) {
                visibleCyclists.push(cyclistMarker.cyclist);
            }
        }

        return visibleCyclists;
    }

    public destroy(): void {
        this.clear();
        this.map.removeLayer(this.layerGroup);
    }
}