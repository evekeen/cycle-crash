import L from 'leaflet';

export interface CrashAnimationOptions {
    duration?: number;
    size?: number;
    color?: string;
    fadeOut?: boolean;
    sound?: boolean;
}

export interface ActiveCrash {
    id: string;
    position: L.LatLng;
    marker: L.CircleMarker;
    startTime: number;
    duration: number;
    cyclistId: string;
    intersectionId: string;
    baseRadius: number;
}

export class CrashAnimation {
    private map: L.Map;
    private crashLayer: L.LayerGroup;
    private activeCrashes: Map<string, ActiveCrash> = new Map();
    private animationFrameId: number | null = null;
    private crashCount = 0;

    private static readonly DEFAULT_OPTIONS: Required<CrashAnimationOptions> = {
        duration: 3000,
        size: 30,
        color: '#ff4444',
        fadeOut: true,
        sound: false
    };

    constructor(map: L.Map) {
        this.map = map;
        this.crashLayer = L.layerGroup().addTo(this.map);
        this.updateCrashStyles();
        this.startAnimationLoop();
    }

    public createCrashAnimation(
        position: L.LatLng,
        cyclistId: string,
        intersectionId: string,
        options: CrashAnimationOptions = {}
    ): string {
        const crashId = `crash_${++this.crashCount}_${cyclistId}`;
        const opts = { ...CrashAnimation.DEFAULT_OPTIONS, ...options };

        const marker = this.createCrashMarker(position, opts);
        this.crashLayer.addLayer(marker);

        const crash: ActiveCrash = {
            id: crashId,
            position,
            marker,
            startTime: Date.now(),
            duration: opts.duration,
            cyclistId,
            intersectionId,
            baseRadius: opts.size / 2
        };

        this.activeCrashes.set(crashId, crash);

        if (opts.sound) {
            this.playCrashSound();
        }

        setTimeout(() => {
            this.animateMarker(marker, opts);
        }, 50);


        return crashId;
    }

    private createCrashMarker(position: L.LatLng, options: Required<CrashAnimationOptions>): L.CircleMarker {
        const marker = L.circleMarker(position, {
            radius: options.size / 6,
            fillColor: options.color,
            color: '#ff0000',
            weight: 4,
            opacity: 1,
            fillOpacity: 0.8,
            className: 'crash-animation-marker'
        });

        marker.bindTooltip('💥 Bicycle Crash!', {
            permanent: false,
            direction: 'top',
            offset: [0, -10],
            className: 'crash-tooltip'
        });

        return marker;
    }


    private animateMarker(marker: L.CircleMarker, options: Required<CrashAnimationOptions>): void {
        const baseRadius = options.size / 6;

        marker.setRadius(baseRadius * 0.3);

        requestAnimationFrame(() => {
            marker.setRadius(baseRadius * 1.5);

            setTimeout(() => {
                marker.setRadius(baseRadius);
            }, 300);
        });
    }


    private startAnimationLoop(): void {
        const animate = () => {
            this.updateAnimations();
            this.animationFrameId = requestAnimationFrame(animate);
        };
        this.animationFrameId = requestAnimationFrame(animate);
    }

    private updateAnimations(): void {
        const currentTime = Date.now();
        const crashesToRemove: string[] = [];

        this.activeCrashes.forEach((crash, crashId) => {
            const elapsed = currentTime - crash.startTime;

            if (elapsed >= crash.duration) {
                crashesToRemove.push(crashId);
            } else {
                this.updateCrashAnimation(crash, elapsed);
            }
        });

        crashesToRemove.forEach(crashId => {
            this.removeCrash(crashId);
        });
    }

    private updateCrashAnimation(crash: ActiveCrash, elapsed: number): void {
        const progress = elapsed / crash.duration;
        const pulseMultiplier = 1 + Math.sin(elapsed * 0.008) * 0.1;
        const newRadius = crash.baseRadius * pulseMultiplier;

        crash.marker.setRadius(newRadius);

        if (progress > 0.6) {
            const opacity = Math.max(0, 1 - (progress - 0.6) / 0.4);
            crash.marker.setStyle({
                opacity: opacity,
                fillOpacity: opacity * 0.8
            });
        }
    }

    private removeCrash(crashId: string): void {
        const crash = this.activeCrashes.get(crashId);
        if (crash) {
            this.crashLayer.removeLayer(crash.marker);
            this.activeCrashes.delete(crashId);
        }
    }

    private playCrashSound(): void {
        try {
            const audio = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+D2u2seChSL0e/CZyEEJnje8N2UQwoVYbzu2vLDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+D2u2seChSL0e/CZyEEJnje8N2UQwoVYbzu2vLDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+D2u2seChSL0e/CZyEEJnje8N2UQwoVYbzu');
            audio.volume = 0.3;
            audio.play().catch(() => {});
        } catch (e) {
        }
    }

    public getActiveCrashes(): ActiveCrash[] {
        return Array.from(this.activeCrashes.values());
    }

    public getCrashCount(): number {
        return this.crashCount;
    }

    public removeCrashById(crashId: string): void {
        this.removeCrash(crashId);
    }

    public clearAllCrashes(): void {
        this.activeCrashes.forEach((_, crashId) => {
            this.removeCrash(crashId);
        });
        console.log('🧹 Cleared all crash animations');
    }

    public createMultipleCrashes(
        crashes: Array<{ position: L.LatLng; cyclistId: string; intersectionId: string; options?: CrashAnimationOptions }>
    ): string[] {
        return crashes.map(crash =>
            this.createCrashAnimation(crash.position, crash.cyclistId, crash.intersectionId, crash.options)
        );
    }

    public updateCrashStyles(): void {
        const style = document.createElement('style');
        style.textContent = `
            .crash-animation-marker {
                z-index: 10000 !important;
                pointer-events: none;
            }

            .crash-tooltip {
                background: #ff4444 !important;
                color: white !important;
                border: none !important;
                border-radius: 4px !important;
                font-weight: bold !important;
                box-shadow: 0 2px 8px rgba(0,0,0,0.3) !important;
            }

            .crash-tooltip::before {
                border-top-color: #ff4444 !important;
            }
        `;

        if (!document.querySelector('#crash-animation-styles')) {
            style.id = 'crash-animation-styles';
            document.head.appendChild(style);
        }
    }

    public destroy(): void {
        if (this.animationFrameId) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }

        this.clearAllCrashes();
        this.map.removeLayer(this.crashLayer);

        const styles = document.querySelector('#crash-animation-styles');
        if (styles) {
            styles.remove();
        }
    }
}