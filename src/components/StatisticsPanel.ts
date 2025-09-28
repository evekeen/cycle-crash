import { SimulationService, SimulationStats } from '../services/SimulationService';

export class StatisticsPanel {
    private simulationService: SimulationService;
    private elements: { [key: string]: HTMLElement } = {};

    constructor(simulationService: SimulationService) {
        this.simulationService = simulationService;
        this.initializeElements();
        this.setupEventListeners();
        this.resetStatistics();
    }

    private initializeElements(): void {
        const elementIds = [
            'crashes',
            'alive',
            'results-modal',
            'final-stats',
            'close-results'
        ];

        elementIds.forEach(id => {
            const element = document.getElementById(id);
            if (element) {
                this.elements[id] = element;
            } else {
                console.warn(`⚠️ Statistics element not found: ${id}`);
            }
        });
    }

    private setupEventListeners(): void {
        this.simulationService.addEventListener('simulation-update', (stats: SimulationStats) => {
            this.updateStatistics(stats);
        });

        this.simulationService.addEventListener('simulation-ended', (stats: SimulationStats) => {
            this.showFinalResults(stats);
        });

        this.simulationService.addEventListener('cyclist-crashed', () => {
            this.updateStatistics(this.simulationService.getStats());
        });

        this.simulationService.addEventListener('cyclist-completed', () => {
            this.updateStatistics(this.simulationService.getStats());
        });

        if (this.elements['close-results']) {
            this.elements['close-results'].addEventListener('click', () => {
                this.hideFinalResults();
            });
        }
    }

    private updateStatistics(stats: SimulationStats): void {
        if (this.elements['crashes']) {
            this.elements['crashes'].textContent = stats.totalCrashes.toString();
        }

        if (this.elements['alive']) {
            const aliveCyclists = Math.max(0, stats.initialCyclistCount - stats.totalCrashes);
            this.elements['alive'].textContent = aliveCyclists.toString();
        }

    }

    private showFinalResults(stats: SimulationStats): void {
        const finalStatsElement = this.elements['final-stats'];
        if (!finalStatsElement) return;

        const aliveCyclists = Math.max(0, stats.initialCyclistCount - stats.totalCrashes);
        const elapsedMinutes = Math.round(stats.elapsedTime / (1000 * 60));

        finalStatsElement.innerHTML = `
            <div class="final-results">
                <div class="stat-item">
                    <span class="stat-label">Crashes:</span>
                    <span class="stat-value">${stats.totalCrashes}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">Alive:</span>
                    <span class="stat-value">${aliveCyclists}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">Simulation Time:</span>
                    <span class="stat-value">${elapsedMinutes} minutes</span>
                </div>
            </div>
        `;

        if (this.elements['results-modal']) {
            this.elements['results-modal'].classList.remove('hidden');
        }

        console.log('🏁 Final simulation results displayed', stats);
    }

    private hideFinalResults(): void {
        if (this.elements['results-modal']) {
            this.elements['results-modal'].classList.add('hidden');
        }
    }

    public resetStatistics(): void {
        if (this.elements['crashes']) {
            this.elements['crashes'].textContent = '0';
        }
        if (this.elements['alive']) {
            this.elements['alive'].textContent = '0';
        }

        this.hideFinalResults();
        console.log('📊 Statistics reset');
    }

    public getCurrentStats(): { crashes: number; alive: number } {
        const stats = this.simulationService.getStats();
        const aliveCyclists = Math.max(0, stats.initialCyclistCount - stats.totalCrashes);

        return {
            crashes: stats.totalCrashes,
            alive: aliveCyclists
        };
    }

    public destroy(): void {
        console.log('🧹 StatisticsPanel destroyed');
    }
}