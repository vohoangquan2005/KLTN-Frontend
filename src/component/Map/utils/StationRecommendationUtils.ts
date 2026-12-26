// Tính toán đề xuất trạm sạc dọc tuyến đường dựa trên dung lượng pin và quãng đường còn lại.

import type { RouteGeometry } from "@/src/types/route";
import type { StationFeature } from "@/src/types/station";
import type { StationPileSummary } from "@/src/component/Map/service/StationPowerService";
import {
    calculateNavigationProgress,
    distanceBetween,
} from "@/src/component/Map/utils/NavigationUtils";

export interface BatteryInfo {
    batteryPercent: number;
    remainingRangeKm: number;
    fullRangeKm: number;
}

export interface RecommendedStop {
    stopNumber: number;
    station: StationFeature;
    /** Khoảng cách chặng từ vị trí bắt đầu chặng (xe hoặc trạm trước) tới trạm này (mét) */
    legDistanceM: number;
    /** Khoảng cách dọc tuyến tính từ vị trí hiện tại của xe tới trạm này (mét) */
    distanceFromStartM: number;
    /** Vị trí chiếu của trạm dọc tuyến đường (mét tính từ điểm xuất phát của tuyến) */
    alongRouteM: number;
    /** Khoảng cách vuông góc từ trạm ra tuyến đường (mét) */
    offRouteM: number;
    /** Giới hạn quãng đường dùng để đề xuất trạm này (km) */
    budgetRangeKm: number;
    /** Trạm đầu tiên dùng remainingRangeKm, các trạm sau dùng fullRangeKm */
    rangeBasis: "remaining" | "full";
    /** Công suất tối đa của trạm (nếu có dữ liệu) */
    maxPowerKw?: number;
    /** Tổng số cổng của trạm (nếu có dữ liệu) */
    totalPorts?: number;
}

export type RecommendationStatus =
    | "ok"
    | "destination_reachable"
    | "partial"
    | "no_station_in_range";

export interface RecommendationPlan {
    status: RecommendationStatus;
    stops: RecommendedStop[];
    remainingToDestinationM: number;
    destinationReachable: boolean;
    nearestAheadDistanceM?: number;
    message: string;
}

interface ProjectedStation {
    station: StationFeature;
    alongRouteM: number;
    offRouteM: number;
}

const MIN_AHEAD_OFFSET_M = 30;
const MAX_STOPS_LIMIT = 50;

/**
 * Tính điểm cho từng trạm sạc nằm trong phạm vi có thể di chuyển được.
 * Ưu tiên:
 * - Tiến xa dọc tuyến để giảm số lần dừng sạc nhưng vẫn giữ vùng đệm an toàn (~90% tầm hoạt động).
 * - Gần sát tuyến đường chính (giảm quãng đường rẽ vào/ra).
 * - Công suất cao & nhiều cổng sạc (nếu có dữ liệu).
 */
function scoreCandidate(
    legDistanceM: number,
    budgetRangeM: number,
    offRouteM: number,
    summary?: StationPileSummary
): number {
    const progressRatio = Math.min(1, Math.max(0, legDistanceM / budgetRangeM));

    const progressScore =
        progressRatio <= 0.9
            ? progressRatio / 0.9
            : 1 - ((progressRatio - 0.9) / 0.1) * 0.2;

    const detourScore = 1 / (1 + offRouteM / 500);

    const powerScore = summary
        ? Math.min(1, summary.max_power_kw / 150) * 0.7 +
          Math.min(1, summary.total_ports / 10) * 0.3
        : 0.5;

    return progressScore * 0.55 + detourScore * 0.3 + powerScore * 0.15;
}

export function formatDistanceMeters(meters: number): string {
    if (!Number.isFinite(meters) || meters < 0) {
        return "Không rõ";
    }

    if (meters < 1000) {
        return `${Math.round(meters)} m`;
    }

    return `${(meters / 1000).toFixed(2)} km`;
}

/**
 * Đề xuất chuỗi trạm sạc tốt nhất dọc tuyến đường.
 * - Trạm đầu tiên: bắt buộc nằm trong remainingRangeKm tính từ vị trí hiện tại.
 * - Các trạm tiếp theo: bắt buộc nằm trong fullRangeKm tính từ trạm sạc trước đó.
 */
export function calculateChargingRecommendations(params: {
    geometry: RouteGeometry;
    stations: StationFeature[];
    batteryInfo: BatteryInfo;
    currentPosition?: { lat: number; lon: number } | null;
    fallbackTraveledDistanceM?: number;
    pileSummaries?: Record<string, StationPileSummary>;
}): RecommendationPlan {
    const {
        geometry,
        stations,
        batteryInfo,
        currentPosition,
        fallbackTraveledDistanceM = 0,
        pileSummaries = {},
    } = params;

    const remainingRangeM = batteryInfo.remainingRangeKm * 1000;
    const fullRangeM = batteryInfo.fullRangeKm * 1000;

    // Xác định tổng chiều dài tuyến và vị trí hiện tại dọc tuyến
    const refCoord: [number, number] | null = currentPosition
        ? [currentPosition.lon, currentPosition.lat]
        : null;

    const firstRouteCoord =
        geometry.type === "LineString"
            ? geometry.coordinates[0]
            : geometry.coordinates[0]?.[0];

    const baseProgress = refCoord
        ? calculateNavigationProgress(geometry, refCoord[0], refCoord[1])
        : firstRouteCoord
          ? calculateNavigationProgress(
                geometry,
                firstRouteCoord[0],
                firstRouteCoord[1]
            )
          : null;

    if (!baseProgress) {
        return {
            status: "no_station_in_range",
            stops: [],
            remainingToDestinationM: 0,
            destinationReachable: false,
            message: "Không thể phân tích hình học tuyến đường hiện tại.",
        };
    }

    const totalRouteDistanceM = baseProgress.totalDistance;
    const currentAlongM = refCoord
        ? baseProgress.traveledDistance
        : Math.max(0, Math.min(totalRouteDistanceM, fallbackTraveledDistanceM));
    const currentOffRouteM = refCoord ? baseProgress.distanceFromRoute : 0;

    const remainingToDestinationM =
        Math.max(0, totalRouteDistanceM - currentAlongM) + currentOffRouteM;

    // Nếu xe đủ pin để đi thẳng đến điểm đến
    if (remainingToDestinationM <= remainingRangeM) {
        return {
            status: "destination_reachable",
            stops: [],
            remainingToDestinationM,
            destinationReachable: true,
            message: `Với ${batteryInfo.remainingRangeKm} km còn lại, xe có thể đi thẳng đến điểm đến (${formatDistanceMeters(remainingToDestinationM)}) mà không cần dừng sạc.`,
        };
    }

    // Chiếu tất cả trạm sạc lên tuyến đường hiện tại
    const projectedStations: ProjectedStation[] = [];

    for (const station of stations) {
        const [lon, lat] = station.geometry.coordinates;
        const progress = calculateNavigationProgress(geometry, lon, lat);
        if (!progress) continue;

        projectedStations.push({
            station,
            alongRouteM: progress.traveledDistance,
            offRouteM: progress.distanceFromRoute,
        });
    }

    const stops: RecommendedStop[] = [];
    const usedIds = new Set<string>();

    let legStartAlongM = currentAlongM;
    let legStartOffRouteM = currentOffRouteM;
    let destinationReachable = false;
    let nearestAheadDistanceM: number | undefined;

    for (let step = 0; step < MAX_STOPS_LIMIT; step++) {
        const isFirstStop = step === 0;
        const budgetRangeM = isFirstStop ? remainingRangeM : fullRangeM;
        const budgetRangeKm = isFirstStop
            ? batteryInfo.remainingRangeKm
            : batteryInfo.fullRangeKm;

        const remainingFromLegStartM =
            Math.max(0, totalRouteDistanceM - legStartAlongM) + legStartOffRouteM;

        if (remainingFromLegStartM <= budgetRangeM) {
            destinationReachable = true;
            break;
        }

        // Lọc các trạm phía trước và đảm bảo tuyệt đối KHÔNG vượt quá quãng đường có thể đi
        let bestCandidate: {
            projected: ProjectedStation;
            legDistanceM: number;
            score: number;
        } | null = null;

        for (const projected of projectedStations) {
            const stationId = String(projected.station.properties.id);
            if (usedIds.has(stationId)) continue;

            const forwardM = projected.alongRouteM - legStartAlongM;
            if (forwardM <= MIN_AHEAD_OFFSET_M) continue;

            const legDistanceM =
                legStartOffRouteM + forwardM + projected.offRouteM;

            if (isFirstStop) {
                if (
                    nearestAheadDistanceM === undefined ||
                    legDistanceM < nearestAheadDistanceM
                ) {
                    nearestAheadDistanceM = legDistanceM;
                }

                // Kiểm tra thêm khoảng cách đường thẳng từ GPS hiện tại (nếu có)
                if (refCoord) {
                    const directM = distanceBetween(
                        refCoord,
                        projected.station.geometry.coordinates
                    );
                    if (directM > budgetRangeM) continue;
                }
            }

            // Ràng buộc cứng: KHÔNG chọn trạm sạc vượt quá khoảng cách dự kiến xe còn đi được
            if (legDistanceM > budgetRangeM) continue;

            const summary = pileSummaries[stationId];
            const score = scoreCandidate(
                legDistanceM,
                budgetRangeM,
                projected.offRouteM,
                summary
            );

            if (!bestCandidate || score > bestCandidate.score) {
                bestCandidate = {
                    projected,
                    legDistanceM,
                    score,
                };
            }
        }

        if (!bestCandidate) {
            break;
        }

        const chosen = bestCandidate.projected;
        const chosenId = String(chosen.station.properties.id);
        const summary = pileSummaries[chosenId];

        usedIds.add(chosenId);

        stops.push({
            stopNumber: step + 1,
            station: chosen.station,
            legDistanceM: bestCandidate.legDistanceM,
            distanceFromStartM:
                Math.max(0, chosen.alongRouteM - currentAlongM) +
                currentOffRouteM +
                chosen.offRouteM,
            alongRouteM: chosen.alongRouteM,
            offRouteM: chosen.offRouteM,
            budgetRangeKm,
            rangeBasis: isFirstStop ? "remaining" : "full",
            maxPowerKw: summary?.max_power_kw,
            totalPorts: summary?.total_ports,
        });

        // Sau trạm sạc đầu tiên, các chặng tiếp theo dùng fullRangeKm từ trạm vừa dừng
        legStartAlongM = chosen.alongRouteM;
        legStartOffRouteM = chosen.offRouteM;
    }

    if (stops.length === 0) {
        const nearestNote =
            nearestAheadDistanceM !== undefined
                ? ` Trạm gần nhất phía trước cách khoảng ${formatDistanceMeters(nearestAheadDistanceM)}.`
                : "";

        return {
            status: "no_station_in_range",
            stops: [],
            remainingToDestinationM,
            destinationReachable: false,
            nearestAheadDistanceM,
            message: `Không tìm thấy trạm sạc nào nằm trong phạm vi ${batteryInfo.remainingRangeKm} km.${nearestNote}`,
        };
    }

    if (!destinationReachable) {
        return {
            status: "partial",
            stops,
            remainingToDestinationM,
            destinationReachable: false,
            nearestAheadDistanceM,
            message: `Đã đề xuất ${stops.length} trạm sạc, nhưng chặng sau trạm cuối không có trạm sạc nào trong phạm vi ${batteryInfo.fullRangeKm} km khi đầy pin.`,
        };
    }

    return {
        status: "ok",
        stops,
        remainingToDestinationM,
        destinationReachable: true,
        nearestAheadDistanceM,
        message:
            stops.length === 1
                ? `Đã đề xuất 1 trạm sạc tối ưu trong phạm vi ${batteryInfo.remainingRangeKm} km để đi đến đích.`
                : `Đã đề xuất ${stops.length} trạm sạc (trạm 1 theo ${batteryInfo.remainingRangeKm} km còn lại, các trạm sau theo ${batteryInfo.fullRangeKm} km khi đầy 100%).`,
    };
}
