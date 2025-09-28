export class CrashProbabilityUtils {
    private static readonly DANGEROUS_TIMES = [
        { hour: 12, minute: 0, riskMultiplier: 2.1 }, // Noon - fatal crash time
        { hour: 16, minute: 30, riskMultiplier: 2.3 }  // 4:30 PM - fatal crash time
    ];

    private static readonly PEAK_TRAFFIC_HOURS = [
        { start: 7, end: 9, riskMultiplier: 1.5 },    // Morning rush
        { start: 17, end: 19, riskMultiplier: 1.7 }   // Evening rush (includes 4:30 PM)
    ];

    public static calculateTimeBasedRisk(timeMs: number): number {
        const date = new Date(timeMs);
        const hour = date.getHours();
        const minute = date.getMinutes();

        let riskMultiplier = 1.0;

        // Check for specific dangerous times
        for (const dangerousTime of this.DANGEROUS_TIMES) {
            const timeDiffMinutes = Math.abs(
                (hour - dangerousTime.hour) * 60 + (minute - dangerousTime.minute)
            );

            if (timeDiffMinutes <= 30) {
                const proximityFactor = 1 - (timeDiffMinutes / 30);
                riskMultiplier = Math.max(riskMultiplier,
                    1 + (dangerousTime.riskMultiplier - 1) * proximityFactor
                );
            }
        }

        // Check for peak traffic hours
        for (const peakHour of this.PEAK_TRAFFIC_HOURS) {
            if (hour >= peakHour.start && hour < peakHour.end) {
                riskMultiplier = Math.max(riskMultiplier, peakHour.riskMultiplier);
            }
        }

        // Lower risk during nighttime (11 PM - 5 AM)
        if (hour >= 23 || hour < 5) {
            riskMultiplier *= 0.4;
        }

        // Lower risk during early morning (5 AM - 7 AM)
        if (hour >= 5 && hour < 7) {
            riskMultiplier *= 0.6;
        }

        return Math.min(riskMultiplier, 3.0); // Cap at 3x risk
    }

    public static getTimeRiskDescription(timeMs: number): string {
        const riskMultiplier = this.calculateTimeBasedRisk(timeMs);
        const date = new Date(timeMs);
        const timeString = date.toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit'
        });

        if (riskMultiplier >= 2.0) {
            return `${timeString} - High Risk Time (${riskMultiplier.toFixed(1)}x)`;
        } else if (riskMultiplier >= 1.5) {
            return `${timeString} - Elevated Risk (${riskMultiplier.toFixed(1)}x)`;
        } else if (riskMultiplier < 0.8) {
            return `${timeString} - Low Risk Period (${riskMultiplier.toFixed(1)}x)`;
        } else {
            return `${timeString} - Normal Risk (${riskMultiplier.toFixed(1)}x)`;
        }
    }

    public static isDangerousTime(timeMs: number): boolean {
        return this.calculateTimeBasedRisk(timeMs) >= 1.8;
    }

    public static getNextDangerousTime(currentTimeMs: number): Date {
        const current = new Date(currentTimeMs);
        const today = new Date(current.getFullYear(), current.getMonth(), current.getDate());

        const dangerousTimes = this.DANGEROUS_TIMES.map(dt => {
            const time = new Date(today);
            time.setHours(dt.hour, dt.minute, 0, 0);
            return time;
        });

        // Find next dangerous time today
        for (const dangerousTime of dangerousTimes) {
            if (dangerousTime > current) {
                return dangerousTime;
            }
        }

        // If no more dangerous times today, return first one tomorrow
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);
        tomorrow.setHours(this.DANGEROUS_TIMES[0].hour, this.DANGEROUS_TIMES[0].minute, 0, 0);

        return tomorrow;
    }

    public static simulateHourlyRisk(): Array<{ hour: number; risk: number; description: string }> {
        const today = new Date();
        today.setMinutes(0, 0, 0);

        const hourlyData = [];

        for (let hour = 0; hour < 24; hour++) {
            const testTime = new Date(today);
            testTime.setHours(hour);

            const risk = this.calculateTimeBasedRisk(testTime.getTime());
            const description = this.getTimeRiskDescription(testTime.getTime());

            hourlyData.push({
                hour,
                risk,
                description
            });
        }

        return hourlyData;
    }

    public static adjustCrashProbability(baseProbability: number, timeMs: number, weatherMultiplier: number = 1): number {
        const timeRisk = this.calculateTimeBasedRisk(timeMs);
        const adjustedProbability = baseProbability * timeRisk * weatherMultiplier;

        return Math.min(Math.max(adjustedProbability, 0), 1);
    }
}