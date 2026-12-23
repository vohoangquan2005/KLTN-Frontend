// Nhận hình học tuyến đường, tọa độ GPS hiện tại
// Tính toán tiến trình di chuyển, khoảng cách đã đi, khoảng cách còn lại, phần trăm tiến trình và khoảng cách từ tuyến đường.
import type {
    RouteGeometry,
    RoutePosition,
} from "@/src/types/route";

export interface NavigationProgress {
    totalDistance: number;
    traveledDistance: number;
    remainingDistance: number;
    progressPercentage: number;
    distanceFromRoute: number;
}

// Tính khoảng cách giữa hai tọa độ theo công thức Haversine
function calculateDistance(
    point1: RoutePosition,
    point2: RoutePosition
): number {
    const EARTH_RADIUS = 6371000;

    const toRadians = (degrees: number) =>
        (degrees * Math.PI) / 180;

    const lat1 = toRadians(point1[1]);
    const lat2 = toRadians(point2[1]);

    const deltaLat = toRadians(point2[1] - point1[1]);
    const deltaLon = toRadians(point2[0] - point1[0]);

    const a =
        Math.sin(deltaLat / 2) ** 2 +
        Math.cos(lat1) *
            Math.cos(lat2) *
            Math.sin(deltaLon / 2) ** 2;

    return (
        EARTH_RADIUS *
        2 *
        Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
    );
}

// Chuyển LineString hoặc MultiLineString thành danh sách tọa độ
function getRouteCoordinates(
    geometry: RouteGeometry
): RoutePosition[] {
    if (geometry.type === "LineString") {
        return geometry.coordinates;
    }

    return geometry.coordinates.flat();
}

// Tính tiến trình di chuyển trên tuyến đường
export function calculateNavigationProgress(
    geometry: RouteGeometry,
    longitude: number,
    latitude: number
): NavigationProgress | null {
    const coordinates = getRouteCoordinates(geometry);

    if (coordinates.length < 2) {
        return null;
    }

    const currentPosition: RoutePosition = [
        longitude,
        latitude,
    ];

    // Tính chiều dài từng đoạn
    const segmentLengths: number[] = [];

    let totalDistance = 0;

    for (let i = 0; i < coordinates.length - 1; i++) {
        const distance = calculateDistance(
            coordinates[i],
            coordinates[i + 1]
        );

        segmentLengths.push(distance);
        totalDistance += distance;
    }

    if (totalDistance <= 0) {
        return null;
    }

    // Tìm đoạn đường gần vị trí GPS nhất
    let nearestSegmentIndex = 0;
    let nearestSegmentRatio = 0;
    let minimumDistance = Infinity;

    const currentLatRadians =
        (latitude * Math.PI) / 180;

    const metersPerDegreeLat = 111320;
    const metersPerDegreeLon =
        111320 * Math.cos(currentLatRadians);

    for (let i = 0; i < coordinates.length - 1; i++) {
        const start = coordinates[i];
        const end = coordinates[i + 1];

        const startX =
            (start[0] - longitude) * metersPerDegreeLon;

        const startY =
            (start[1] - latitude) * metersPerDegreeLat;

        const endX =
            (end[0] - longitude) * metersPerDegreeLon;

        const endY =
            (end[1] - latitude) * metersPerDegreeLat;

        const dx = endX - startX;
        const dy = endY - startY;

        const segmentLengthSquared =
            dx * dx + dy * dy;

        let ratio = 0;

        if (segmentLengthSquared > 0) {
            ratio = Math.max(
                0,
                Math.min(
                    1,
                    -(
                        startX * dx +
                        startY * dy
                    ) / segmentLengthSquared
                )
            );
        }

        const projectedX = startX + ratio * dx;
        const projectedY = startY + ratio * dy;

        const distance = Math.sqrt(
            projectedX * projectedX +
            projectedY * projectedY
        );

        if (distance < minimumDistance) {
            minimumDistance = distance;
            nearestSegmentIndex = i;
            nearestSegmentRatio = ratio;
        }
    }

    // Tính khoảng cách đã đi đến vị trí gần nhất trên tuyến
    let traveledDistance = 0;

    for (let i = 0; i < nearestSegmentIndex; i++) {
        traveledDistance += segmentLengths[i];
    }

    traveledDistance +=
        segmentLengths[nearestSegmentIndex] *
        nearestSegmentRatio;

    // Khoảng cách còn lại
    const remainingDistance = Math.max(
        0,
        totalDistance - traveledDistance
    );

    const progressPercentage = Math.min(
        100,
        Math.max(
            0,
            (traveledDistance / totalDistance) * 100
        )
    );

    return {
        totalDistance,
        traveledDistance,
        remainingDistance,
        progressPercentage,
        distanceFromRoute: minimumDistance,
    };
}
