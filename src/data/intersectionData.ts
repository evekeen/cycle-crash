import L from 'leaflet';
import { Intersection } from '../types';
import cambridgeIntersections from './cambridge-intersections.json';

interface CambridgeIntersectionFeature {
    type: 'Feature';
    id: number;
    geometry: {
        type: 'Point';
        coordinates: [number, number]; // [longitude, latitude]
    };
    properties: {
        Intersection: string;
        NodeNumber: number;
        GlobalID: string;
        lon: number;
        lat: number;
        P_X: number;
        P_Y: number;
        last_edited_date: string;
        IntersectingStreetCount: number;
    };
}

interface CambridgeGeoJSON {
    type: 'FeatureCollection';
    features: CambridgeIntersectionFeature[];
}

function calculateTrafficDensity(streetCount: number, intersectionName?: string | null): number {
    const name = intersectionName?.toLowerCase() || '';

    if (name.includes('harvard square') || name.includes('central square') ||
        name.includes('kendall square') || name.includes('porter square')) {
        return 0.85 + Math.random() * 0.1;
    }

    if (name.includes('massachusetts ave') || name.includes('mass ave') ||
        name.includes('broadway') || name.includes('cambridge st')) {
        return 0.6 + Math.random() * 0.2;
    }

    if (streetCount >= 4) {
        return 0.7 + Math.random() * 0.15;
    } else if (streetCount === 3) {
        return 0.5 + Math.random() * 0.2;
    } else {
        return 0.3 + Math.random() * 0.3;
    }
}

function determineIntersectionType(streetCount: number, trafficDensity: number): 'major' | 'medium' | 'minor' {
    if (trafficDensity > 0.8 || streetCount >= 4) {
        return 'major';
    } else if (trafficDensity > 0.5 || streetCount === 3) {
        return 'medium';
    } else {
        return 'minor';
    }
}

function createIntersectionId(feature: CambridgeIntersectionFeature): string {
    if (feature.properties.Intersection) {
        const name = feature.properties.Intersection
            .toLowerCase()
            .replace(/[^a-z0-9&\s]/g, '')
            .replace(/\s+/g, '-')
            .replace(/&/g, 'and');
        return `${name}-${feature.id}`;
    } else {
        const lat = feature.geometry.coordinates[1].toFixed(4);
        const lng = feature.geometry.coordinates[0].toFixed(4);
        return `intersection-${lat}-${lng}-${feature.id}`;
    }
}

export function loadCambridgeIntersections(maxIntersections?: number): Intersection[] {
    const geoJson = cambridgeIntersections as CambridgeGeoJSON;
    const intersections: Intersection[] = [];
    const limit = maxIntersections || geoJson.features.length;
    let skippedCount = 0;
    let unnamedCount = 0;

    console.log(`📍 Loading ${Math.min(limit, geoJson.features.length)} Cambridge intersections from official GIS data`);

    for (let i = 0; i < Math.min(limit, geoJson.features.length); i++) {
        const feature = geoJson.features[i];

        if (!feature.geometry?.coordinates || feature.geometry.coordinates.length !== 2) {
            console.warn(`⚠️ Skipping intersection ${feature.id}: missing coordinates`);
            skippedCount++;
            continue;
        }

        const [longitude, latitude] = feature.geometry.coordinates;

        if (!longitude || !latitude || isNaN(longitude) || isNaN(latitude)) {
            console.warn(`⚠️ Skipping intersection ${feature.id}: invalid coordinates`);
            skippedCount++;
            continue;
        }

        const streetCount = feature.properties?.IntersectingStreetCount || 2;
        const intersectionName = feature.properties?.Intersection;

        if (!intersectionName) {
            unnamedCount++;
        }

        const trafficDensity = calculateTrafficDensity(streetCount, intersectionName);
        const type = determineIntersectionType(streetCount, trafficDensity);
        const id = createIntersectionId(feature);

        const intersection: Intersection = {
            id,
            location: L.latLng(latitude, longitude),
            type,
            trafficDensity: Math.min(trafficDensity, 1.0)
        };

        intersections.push(intersection);
    }

    const majorCount = intersections.filter(i => i.type === 'major').length;
    const mediumCount = intersections.filter(i => i.type === 'medium').length;
    const minorCount = intersections.filter(i => i.type === 'minor').length;

    console.log(`✅ Processed ${intersections.length} intersections:`);
    console.log(`   - Major: ${majorCount} (${(majorCount/intersections.length*100).toFixed(1)}%)`);
    console.log(`   - Medium: ${mediumCount} (${(mediumCount/intersections.length*100).toFixed(1)}%)`);
    console.log(`   - Minor: ${minorCount} (${(minorCount/intersections.length*100).toFixed(1)}%)`);

    if (skippedCount > 0) {
        console.log(`⚠️ Skipped ${skippedCount} intersections due to invalid data`);
    }

    if (unnamedCount > 0) {
        console.log(`📍 Generated IDs for ${unnamedCount} unnamed intersections`);
    }

    return intersections;
}

export function getCambridgeIntersectionCount(): number {
    const geoJson = cambridgeIntersections as CambridgeGeoJSON;
    return geoJson.features.length;
}
