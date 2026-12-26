"use client";

import {
    useCallback,
    useEffect,
    useRef,
    useState,
} from "react";

import type { Map as MapLibreMap } from "maplibre-gl";

import type { RouteGeometry } from "@/src/types/route";
import type { StationFeature } from "@/src/types/station";
import type { NavigationProgress } from "@/src/component/Map/utils/NavigationUtils";
import { distanceBetween } from "@/src/component/Map/utils/NavigationUtils";
import {
    fetchStationPileSummaries,
    type StationPileSummary,
} from "@/src/component/Map/service/StationPowerService";
import {
    calculateChargingRecommendations,
    type BatteryInfo,
    type RecommendationPlan,
} from "@/src/component/Map/utils/StationRecommendationUtils";
import {
    clearRecommendedStationMarkers,
    setRecommendedStationMarkers,
} from "@/src/component/Map/layers/RecommendedStationLayer";

const PROXIMITY_THRESHOLDS_M = [500, 100, 50];
const AUTO_ADVANCE_DEPARTURE_M = 150;

interface UseStationRecommendationOptions {
    map: MapLibreMap | null;
    routeGeometry: RouteGeometry | null;
    stations: StationFeature[];
    loadingStations: boolean;
    navigationActive: boolean;
    navigationProgress: NavigationProgress | null;
    navigationPosition?: { lat: number; lon: number } | null;
    onStationSelect: (station: StationFeature) => void;
    onNotification: (
        type: "success" | "error" | "warning" | "info",
        message: string,
        duration?: number
    ) => void;
}

export function useStationRecommendation({
    map,
    routeGeometry,
    stations,
    loadingStations,
    navigationActive,
    navigationProgress,
    navigationPosition,
    onStationSelect,
    onNotification,
}: UseStationRecommendationOptions) {
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [batteryInfo, setBatteryInfo] =
        useState<BatteryInfo | null>(null);
    const [plan, setPlan] =
        useState<RecommendationPlan | null>(null);
    const [activeStopIndex, setActiveStopIndex] = useState(0);
    const [loading, setLoading] = useState(false);
    const [liveDistanceToTargetM, setLiveDistanceToTargetM] =
        useState<number | null>(null);

    const notifiedThresholdsRef = useRef<Map<string, Set<number>>>(
        new Map()
    );
    const arrivedStopsRef = useRef<Set<string>>(new Set());
    const pileSummariesRef = useRef<Record<string, StationPileSummary>>({});
    const abortRef = useRef<AbortController | null>(null);
    const lastRerouteKeyRef = useRef<string | null>(null);

    // Xóa toàn bộ đề xuất và marker trên bản đồ
    const clearRecommendation = useCallback(() => {
        abortRef.current?.abort();
        abortRef.current = null;

        setIsFormOpen(false);
        setBatteryInfo(null);
        setPlan(null);
        setActiveStopIndex(0);
        setLoading(false);
        setLiveDistanceToTargetM(null);

        notifiedThresholdsRef.current.clear();
        arrivedStopsRef.current.clear();
        lastRerouteKeyRef.current = null;

        clearRecommendedStationMarkers(map);
    }, [map]);

    // Tải tóm tắt công suất & tính đề xuất trạm sạc
    const computePlan = useCallback(
        async (
            info: BatteryInfo,
            options?: { resetAlerts?: boolean; silent?: boolean }
        ) => {
            if (!routeGeometry) {
                if (!options?.silent) {
                    onNotification(
                        "warning",
                        "Chưa có tuyến đường đang hoạt động.",
                        3000
                    );
                }
                return;
            }

            if (loadingStations) {
                if (!options?.silent) {
                    onNotification(
                        "info",
                        "Đang cập nhật danh sách trạm sạc dọc tuyến. Vui lòng thử lại sau giây lát.",
                        3000
                    );
                }
                return;
            }

            abortRef.current?.abort();
            const controller = new AbortController();
            abortRef.current = controller;

            setLoading(true);

            try {
                // Chỉ gọi API cho các trạm chưa có trong bộ nhớ đệm
                const missingIds = stations
                    .map((s) => String(s.properties.id))
                    .filter((id) => !(id in pileSummariesRef.current));

                if (missingIds.length > 0) {
                    try {
                        const fetched = await fetchStationPileSummaries(
                            missingIds,
                            controller.signal
                        );
                        pileSummariesRef.current = {
                            ...pileSummariesRef.current,
                            ...fetched,
                        };
                    } catch (err) {
                        // Vẫn tiếp tục đề xuất theo quãng đường nếu API tóm tắt công suất tạm lỗi
                        if (err instanceof Error && err.name === "AbortError") {
                            return;
                        }
                    }
                }

                if (controller.signal.aborted) return;

                const nextPlan = calculateChargingRecommendations({
                    geometry: routeGeometry,
                    stations,
                    batteryInfo: info,
                    currentPosition: navigationPosition,
                    fallbackTraveledDistanceM:
                        navigationProgress?.traveledDistance ?? 0,
                    pileSummaries: pileSummariesRef.current,
                });

                if (options?.resetAlerts) {
                    notifiedThresholdsRef.current.clear();
                    arrivedStopsRef.current.clear();
                }

                setBatteryInfo(info);
                setPlan(nextPlan);
                setActiveStopIndex(0);
                setIsFormOpen(false);

                if (navigationPosition && nextPlan.stops.length > 0) {
                    const firstDist = distanceBetween(
                        [navigationPosition.lon, navigationPosition.lat],
                        nextPlan.stops[0].station.geometry.coordinates
                    );
                    setLiveDistanceToTargetM(firstDist);
                } else {
                    setLiveDistanceToTargetM(null);
                }

                if (!options?.silent) {
                    const notifyType =
                        nextPlan.status === "no_station_in_range"
                            ? "warning"
                            : nextPlan.status === "partial"
                              ? "warning"
                              : "success";

                    onNotification(notifyType, nextPlan.message, 5000);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        },
        [
            routeGeometry,
            stations,
            loadingStations,
            navigationPosition,
            navigationProgress?.traveledDistance,
            onNotification,
        ]
    );

    const handleSubmit = useCallback(
        (info: BatteryInfo) => {
            void computePlan(info, { resetAlerts: true, silent: false });
        },
        [computePlan]
    );

    // Chuyển thủ công sang trạm sạc tiếp theo (sau khi sạc đầy 100%)
    const handleAdvanceStop = useCallback(() => {
        if (!plan || activeStopIndex + 1 >= plan.stops.length) {
            return;
        }

        const nextIndex = activeStopIndex + 1;
        const nextStop = plan.stops[nextIndex];
        setActiveStopIndex(nextIndex);

        if (navigationPosition) {
            setLiveDistanceToTargetM(
                distanceBetween(
                    [navigationPosition.lon, navigationPosition.lat],
                    nextStop.station.geometry.coordinates
                )
            );
        }

        onNotification(
            "info",
            `Đang hướng đến trạm sạc #${nextStop.stopNumber}: ${nextStop.station.properties.ten_tram} (dự kiến theo ${nextStop.budgetRangeKm} km khi đầy 100% pin).`,
            5000
        );
    }, [plan, activeStopIndex, navigationPosition, onNotification]);

    // Đồng bộ marker trên bản đồ
    useEffect(() => {
        if (!map || !plan || plan.stops.length === 0 || !navigationActive) {
            clearRecommendedStationMarkers(map);
            return;
        }

        setRecommendedStationMarkers(
            map,
            plan.stops,
            activeStopIndex,
            onStationSelect
        );

        return () => {
            clearRecommendedStationMarkers(map);
        };
    }, [map, plan, activeStopIndex, navigationActive, onStationSelect]);

    // Tự động xóa đề xuất khi dừng dẫn đường hoặc xóa tuyến đường
    useEffect(() => {
        if (!navigationActive || !routeGeometry) {
            clearRecommendation();
        }
    }, [navigationActive, routeGeometry, clearRecommendation]);

    // Tự động tính lại khi tuyến đường thay đổi do lệch tuyến (rerouting)
    useEffect(() => {
        if (
            !navigationActive ||
            !batteryInfo ||
            !plan ||
            !routeGeometry ||
            loadingStations
        ) {
            return;
        }

        const coordsCount =
            routeGeometry.type === "LineString"
                ? routeGeometry.coordinates.length
                : routeGeometry.coordinates.reduce(
                      (sum, line) => sum + line.length,
                      0
                  );
        const currentKey = `${coordsCount}-${stations.length}`;

        if (lastRerouteKeyRef.current === null) {
            lastRerouteKeyRef.current = currentKey;
            return;
        }

        if (lastRerouteKeyRef.current !== currentKey) {
            lastRerouteKeyRef.current = currentKey;
            void computePlan(batteryInfo, {
                resetAlerts: false,
                silent: true,
            });
        }
    }, [
        navigationActive,
        batteryInfo,
        plan,
        routeGeometry,
        stations,
        loadingStations,
        computePlan,
    ]);

    // Cảnh báo khi xe tiến gần trạm sạc đề xuất (500m, 100m, 50m)
    useEffect(() => {
        if (!navigationActive || !navigationPosition || !plan) {
            return;
        }

        const targetStop = plan.stops[activeStopIndex];
        if (!targetStop) {
            setLiveDistanceToTargetM(null);
            return;
        }

        const directDistanceM = distanceBetween(
            [navigationPosition.lon, navigationPosition.lat],
            targetStop.station.geometry.coordinates
        );

        setLiveDistanceToTargetM(directDistanceM);

        const stopKey = `${targetStop.stopNumber}-${targetStop.station.properties.id}`;
        let notified = notifiedThresholdsRef.current.get(stopKey);
        if (!notified) {
            notified = new Set<number>();
            notifiedThresholdsRef.current.set(stopKey, notified);
        }

        const nextStop = plan.stops[activeStopIndex + 1];
        const stationName = targetStop.station.properties.ten_tram;

        // Tìm ngưỡng gần nhất mà xe vừa vượt qua (chỉ thông báo 1 lần mỗi ngưỡng)
        let triggeredThreshold: number | null = null;
        for (const threshold of PROXIMITY_THRESHOLDS_M) {
            if (directDistanceM <= threshold && !notified.has(threshold)) {
                triggeredThreshold = threshold;
            }
        }

        if (triggeredThreshold !== null) {
            for (const threshold of PROXIMITY_THRESHOLDS_M) {
                if (threshold >= triggeredThreshold) {
                    notified.add(threshold);
                }
            }

            if (triggeredThreshold === 500) {
                onNotification(
                    "info",
                    `Còn khoảng 500m nữa là đến trạm sạc đề xuất: ${stationName}.`,
                    5000
                );
            } else if (triggeredThreshold === 100) {
                onNotification(
                    "warning",
                    `Sắp đến trạm sạc đề xuất (${stationName}): còn khoảng 100m.`,
                    5000
                );
            } else if (triggeredThreshold === 50) {
                onNotification(
                    "success",
                    nextStop
                        ? `Bạn sắp đến trạm sạc ${stationName} (còn khoảng 50m). Trạm tiếp theo sau khi sạc đầy 100% pin: ${nextStop.station.properties.ten_tram}.`
                        : `Bạn sắp đến trạm sạc đề xuất ${stationName} (còn khoảng 50m).`,
                    6000
                );
            }
        }

        // Ghi nhận đã đến trạm & tự động chuyển sang trạm tiếp theo nếu xe đi tiếp qua trạm
        if (directDistanceM <= 50) {
            arrivedStopsRef.current.add(stopKey);
        } else if (
            arrivedStopsRef.current.has(stopKey) &&
            directDistanceM > AUTO_ADVANCE_DEPARTURE_M &&
            nextStop
        ) {
            setActiveStopIndex(activeStopIndex + 1);
            onNotification(
                "info",
                `Đã qua trạm #${targetStop.stopNumber}. Đề xuất trạm sạc tiếp theo: #${nextStop.stopNumber} ${nextStop.station.properties.ten_tram} (theo ${nextStop.budgetRangeKm} km khi đầy 100% pin).`,
                5000
            );
        }
    }, [
        navigationActive,
        navigationPosition,
        plan,
        activeStopIndex,
        onNotification,
    ]);

    return {
        isFormOpen,
        setIsFormOpen,
        batteryInfo,
        plan,
        activeStopIndex,
        loading,
        liveDistanceToTargetM,
        handleSubmit,
        handleAdvanceStop,
        clearRecommendation,
    };
}

