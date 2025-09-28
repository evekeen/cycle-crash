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
    marker: L.Marker;
    startTime: number;
    duration: number;
    cyclistId: string;
    intersectionId: string;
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
            intersectionId
        };

        this.activeCrashes.set(crashId, crash);

        if (opts.sound) {
            this.playCrashSound();
        }

        setTimeout(() => {
            this.animateMarker(marker, opts);
        }, 50);

        console.log(`💥 Crash animation created for cyclist ${cyclistId} at ${intersectionId}`);

        return crashId;
    }

    private createCrashMarker(position: L.LatLng, options: Required<CrashAnimationOptions>): L.Marker {
        const icon = L.divIcon({
            className: 'crash-animation-marker',
            html: this.createCrashHTML(options),
            iconSize: [options.size, options.size],
            iconAnchor: [options.size / 2, options.size / 2]
        });

        const marker = L.marker(position, { icon });

        marker.bindTooltip('💥 Bicycle Crash!', {
            permanent: false,
            direction: 'top',
            offset: [0, -options.size / 2 - 5],
            className: 'crash-tooltip'
        });

        return marker;
    }

    private createCrashHTML(options: Required<CrashAnimationOptions>): string {
        return `
            <div class="crash-effect" style="
                width: ${options.size}px;
                height: ${options.size}px;
                background: radial-gradient(circle, ${options.color} 0%, #ff8888 50%, #ffdddd 90%, transparent 100%);
                border-radius: 50%;
                position: relative;
                animation: crashPulse 0.5s ease-out infinite alternate;
                z-index: 10000;
                border: 3px solid #ff0000;
                box-shadow: 0 0 20px rgba(255, 0, 0, 0.8);
            ">
                <div class="crash-splash" style="
                    position: absolute;
                    top: 50%;
                    left: 50%;
                    transform: translate(-50%, -50%);
                    font-size: ${options.size * 0.6}px;
                    color: white;
                    text-shadow: 2px 2px 4px rgba(0,0,0,0.8);
                    font-weight: bold;
                    z-index: 10001;
                ">💥</div>
                <div class="crash-ripple" style="
                    position: absolute;
                    top: 0;
                    left: 0;
                    width: 100%;
                    height: 100%;
                    border: 3px solid ${options.color};
                    border-radius: 50%;
                    animation: crashRipple 1s ease-out infinite;
                "></div>
            </div>
        `;
    }

    private animateMarker(marker: L.Marker, options: Required<CrashAnimationOptions>): void {
        const element = marker.getElement();
        if (!element) {
            console.warn('⚠️ Crash marker element not found, retrying...');
            setTimeout(() => this.animateMarker(marker, options), 100);
            return;
        }

        const crashEffect = element.querySelector('.crash-effect') as HTMLElement;
        if (!crashEffect) {
            console.warn('⚠️ Crash effect element not found, retrying...');
            setTimeout(() => this.animateMarker(marker, options), 100);
            return;
        }

        console.log('🎬 Starting crash animation');
        element.style.zIndex = '10000';

        crashEffect.style.opacity = '1';
        crashEffect.style.transformOrigin = 'center center';
        crashEffect.style.transform = 'scale(0.3)';
        crashEffect.style.transition = 'transform 0.3s ease-out, opacity 0.3s ease-out';

        requestAnimationFrame(() => {
            crashEffect.style.transform = 'scale(1.5)';

            setTimeout(() => {
                crashEffect.style.transform = 'scale(1)';

                if (options.fadeOut) {
                    setTimeout(() => {
                        this.startFadeOut(element, options.duration - 500);
                    }, 500);
                }
            }, 300);
        });
    }

    private startFadeOut(element: HTMLElement, fadeTime: number): void {
        element.style.transition = `opacity ${fadeTime}ms ease-out`;
        element.style.opacity = '0';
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
        const element = crash.marker.getElement();

        if (element) {
            const crashEffect = element.querySelector('.crash-effect') as HTMLElement;
            if (crashEffect) {
                const scale = 1 + Math.sin(elapsed * 0.01) * 0.1;
                const opacity = Math.max(0, 1 - progress);

                crashEffect.style.transformOrigin = 'center center';
                crashEffect.style.transform = `scale(${scale})`;

                if (progress > 0.7) {
                    element.style.opacity = opacity.toString();
                }
            }
        }
    }

    private removeCrash(crashId: string): void {
        const crash = this.activeCrashes.get(crashId);
        if (crash) {
            this.crashLayer.removeLayer(crash.marker);
            this.activeCrashes.delete(crashId);
            console.log(`🧹 Removed crash animation ${crashId}`);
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
            @keyframes crashPulse {
                0% { transform: scale(1); }
                100% { transform: scale(1.1); }
            }

            @keyframes crashRipple {
                0% {
                    transform: scale(1);
                    opacity: 1;
                }
                100% {
                    transform: scale(2);
                    opacity: 0;
                }
            }

            .crash-animation-marker {
                z-index: 10000 !important;
                pointer-events: none;
                position: relative !important;
                transform-origin: center center !important;
            }

            .crash-effect {
                transform-origin: center center !important;
            }

            .crash-ripple {
                transform-origin: center center !important;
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