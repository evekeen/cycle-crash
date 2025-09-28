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
    size: number;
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
            size: opts.size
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

    private createCrashMarker(position: L.LatLng, options: Required<CrashAnimationOptions>): L.Marker {
        const size = options.size;
        const icon = L.divIcon({
            className: 'crash-animation-marker',
            html: this.createTomatoSplatHTML(options),
            iconSize: [size, size],
            iconAnchor: [size / 2, size / 2]
        });

        const marker = L.marker(position, { icon });

        marker.bindTooltip('🍅 Tomato Crash!', {
            permanent: false,
            direction: 'top',
            offset: [0, -size / 2 - 5],
            className: 'crash-tooltip'
        });

        return marker;
    }

    private createTomatoSplatHTML(options: Required<CrashAnimationOptions>): string {
        const size = options.size;
        const centerSize = size * 0.4;

        // Create 8 splash drops at different angles
        const drops = [];
        for (let i = 0; i < 8; i++) {
            const angle = (i * 45) * Math.PI / 180; // 0°, 45°, 90°, 135°, etc.
            const distance = size * 0.3;
            const dropSize = Math.random() * 4 + 2; // Random size 2-6px

            drops.push(`
                <div class="splash-drop" style="
                    position: absolute;
                    width: ${dropSize}px;
                    height: ${dropSize}px;
                    background: #cc2200;
                    border-radius: 50%;
                    top: 50%;
                    left: 50%;
                    transform: translate(-50%, -50%);
                    will-change: transform;
                " data-angle="${angle}" data-distance="${distance}"></div>
            `);
        }

        return `
            <div class="tomato-crash" style="
                width: ${size}px;
                height: ${size}px;
                position: relative;
                pointer-events: none;
            ">
                <!-- Main tomato burst -->
                <div class="tomato-center" style="
                    position: absolute;
                    top: 50%;
                    left: 50%;
                    width: ${centerSize}px;
                    height: ${centerSize}px;
                    background: radial-gradient(circle, #ff3333 0%, #cc2200 50%, #aa1100 80%, transparent 100%);
                    border-radius: 50%;
                    transform: translate(-50%, -50%) scale(0.1);
                    will-change: transform;
                    border: 2px solid #990000;
                "></div>

                <!-- Splash drops -->
                ${drops.join('')}

                <!-- Background juice splatter -->
                <div class="juice-splatter" style="
                    position: absolute;
                    top: 50%;
                    left: 50%;
                    width: ${size * 0.8}px;
                    height: ${size * 0.8}px;
                    background: radial-gradient(circle, rgba(255,51,51,0.3) 0%, rgba(204,34,0,0.2) 50%, transparent 70%);
                    border-radius: 50%;
                    transform: translate(-50%, -50%) scale(0);
                    will-change: transform;
                "></div>
            </div>
        `;
    }

    private animateMarker(marker: L.Marker, options: Required<CrashAnimationOptions>): void {
        const element = marker.getElement();
        if (!element) {
            console.warn('⚠️ Tomato crash marker element not found, retrying...');
            setTimeout(() => this.animateMarker(marker, options), 100);
            return;
        }

        const tomatoCenter = element.querySelector('.tomato-center') as HTMLElement;
        const juiceSplatter = element.querySelector('.juice-splatter') as HTMLElement;
        const splashDrops = element.querySelectorAll('.splash-drop') as NodeListOf<HTMLElement>;

        if (!tomatoCenter || !juiceSplatter) {
            console.warn('⚠️ Tomato animation elements not found, retrying...');
            setTimeout(() => this.animateMarker(marker, options), 100);
            return;
        }

        // Animation sequence
        this.animateTomatoPop(tomatoCenter, juiceSplatter, splashDrops);
    }

    private animateTomatoPop(
        tomatoCenter: HTMLElement,
        juiceSplatter: HTMLElement,
        splashDrops: NodeListOf<HTMLElement>
    ): void {
        // Phase 1: Tomato appears (0-100ms)
        requestAnimationFrame(() => {
            tomatoCenter.style.transform = 'translate(-50%, -50%) scale(0.3)';
            tomatoCenter.style.transition = 'transform 100ms ease-out';

            // Phase 2: Tomato bursts and drops fly out (100-400ms)
            setTimeout(() => {
                // Tomato bursts larger
                tomatoCenter.style.transform = 'translate(-50%, -50%) scale(1.2)';
                tomatoCenter.style.transition = 'transform 200ms ease-out';

                // Juice splatter appears
                juiceSplatter.style.transform = 'translate(-50%, -50%) scale(1)';
                juiceSplatter.style.transition = 'transform 300ms ease-out';

                // Animate splash drops flying outward
                splashDrops.forEach((drop) => {
                    const angle = parseFloat(drop.dataset.angle || '0');
                    const distance = parseFloat(drop.dataset.distance || '0');
                    const randomDistance = distance + (Math.random() * 10 - 5); // Add randomness

                    const x = Math.cos(angle) * randomDistance;
                    const y = Math.sin(angle) * randomDistance;

                    drop.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px)`;
                    drop.style.transition = `transform 400ms ease-out`;
                });

            }, 100);

            // Phase 3: Everything fades out (400ms+)
            setTimeout(() => {
                tomatoCenter.style.opacity = '0';
                juiceSplatter.style.opacity = '0';
                tomatoCenter.style.transition = 'opacity 600ms ease-out';
                juiceSplatter.style.transition = 'opacity 600ms ease-out';

                splashDrops.forEach(drop => {
                    drop.style.opacity = '0';
                    drop.style.transition = 'opacity 600ms ease-out';
                });

            }, 400);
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
        const element = crash.marker.getElement();

        if (element && progress > 0.8) {
            // Final fade out for the entire marker
            const fadeProgress = (progress - 0.8) / 0.2;
            const opacity = Math.max(0, 1 - fadeProgress);
            element.style.opacity = opacity.toString();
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