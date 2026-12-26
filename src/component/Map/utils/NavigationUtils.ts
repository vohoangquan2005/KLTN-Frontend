// Tính tiến trình di chuyển trên tuyến đường, hỗ trợ LineString và MultiLineString.
import type { RouteGeometry, RoutePosition } from "@/src/types/route";

export interface NavigationProgress {
    totalDistance: number;
    traveledDistance: number;
    remainingDistance: number;
    progressPercentage: number;
    distanceFromRoute: number;
}

interface Segment {
    start: RoutePosition;
    end: RoutePosition;
    length: number;
    distanceBefore: number;
}

const EARTH_RADIUS = 6371000;
const radians = (degrees: number) => degrees * Math.PI / 180;

export function distanceBetween(a: RoutePosition, b: RoutePosition): number {
    const lat1 = radians(a[1]);
    const lat2 = radians(b[1]);
    const dLat = radians(b[1] - a[1]);
    const dLon = radians(b[0] - a[0]);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
    return 2 * EARTH_RADIUS * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function getLines(geometry: RouteGeometry): RoutePosition[][] {
    return geometry.type === "LineString" ? [geometry.coordinates] : geometry.coordinates;
}

function createSegments(geometry: RouteGeometry): Segment[] {
    const result: Segment[] = [];
    let distanceBefore = 0;
    for (const line of getLines(geometry)) {
        for (let i = 0; i < line.length - 1; i++) {
            const start = line[i];
            const end = line[i + 1];
            if (![start?.[0], start?.[1], end?.[0], end?.[1]].every(Number.isFinite)) continue;
            const length = distanceBetween(start, end);
            if (length <= 0) continue;
            result.push({ start, end, length, distanceBefore });
            distanceBefore += length;
        }
    }
    return result;
}

export function calculateNavigationProgress(
    geometry: RouteGeometry,
    longitude: number,
    latitude: number
): NavigationProgress | null {
    if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) return null;
    const segments = createSegments(geometry);
    if (segments.length === 0) return null;

    const metersLat = 111320;
    const metersLon = 111320 * Math.cos(radians(latitude));
    const totalDistance = segments.reduce((sum, segment) => sum + segment.length, 0);
    let nearestDistance = Infinity;
    let traveledDistance = 0;

    for (const segment of segments) {
        const sx = (segment.start[0] - longitude) * metersLon;
        const sy = (segment.start[1] - latitude) * metersLat;
        const ex = (segment.end[0] - longitude) * metersLon;
        const ey = (segment.end[1] - latitude) * metersLat;
        const dx = ex - sx;
        const dy = ey - sy;
        const lengthSquared = dx * dx + dy * dy;
        const ratio = lengthSquared > 0
            ? Math.max(0, Math.min(1, -(sx * dx + sy * dy) / lengthSquared))
            : 0;
        const distance = Math.hypot(sx + ratio * dx, sy + ratio * dy);
        if (distance < nearestDistance) {
            nearestDistance = distance;
            traveledDistance = segment.distanceBefore + segment.length * ratio;
        }
    }

    const remainingDistance = Math.max(0, totalDistance - traveledDistance);
    return {
        totalDistance,
        traveledDistance,
        remainingDistance,
        progressPercentage: Math.min(100, Math.max(0, traveledDistance / totalDistance * 100)),
        distanceFromRoute: nearestDistance,
    };
}
