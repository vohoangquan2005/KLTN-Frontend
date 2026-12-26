
// Lấy GPS, theo dõi vị trí và quản lý dẫn đường.

"use client";

import {
    useCallback,
    useEffect,
    useRef,
} from "react";

import type {
    Map as MapLibreMap,
} from "maplibre-gl";

import type {
    RouteGeometry,
} from "@/src/types/route";

import type {
    NavigationCallbacks,
    NavigationDestination,
} from "@/src/types/navigation";

import type {
    NavigationProgress,
} from "@/src/component/Map/utils/NavigationUtils";

import {
    fetchRoute,
} from "@/src/component/Map/service/RouteService";

import {
    addRouteLayer,
    clearRouteLayer,
} from "@/src/component/Map/layers/RouteLayer";

interface UseNavigationOptions {
    map: MapLibreMap | null;
    apiKey: string;

    updateUserLocation: (
        longitude: number,
        latitude: number,
        heading: number | null
    ) => void;

    beginRerouting: (
        geometry: RouteGeometry,
        destination: NavigationDestination,
        onRouteGeometryChange: (
            geometry: RouteGeometry
        ) => void
    ) => number;

    checkPosition: (
        longitude: number,
        latitude: number,
        accuracy: number,
        session: number
    ) => NavigationProgress | null;

    resetRerouting: () => void;

    onNotification: (
        type: "success" | "error" | "warning" | "info",
        message: string,
        duration?: number
    ) => void;
}

export function useNavigation({
    map,
    apiKey,
    updateUserLocation,
    beginRerouting,
    checkPosition,
    resetRerouting,
    onNotification,
}: UseNavigationOptions) {
    // ==========================================
    // 1. REFS QUẢN LÝ GPS
    // ==========================================

    const watchIdRef = useRef<number | null>(null);

    // Quản lý phiên yêu cầu bắt đầu dẫn đường.
    const requestSessionRef = useRef(0);

    // ==========================================
    // 2. XÓA WATCH POSITION
    // ==========================================

    const clearWatch = useCallback(() => {
        if (
            watchIdRef.current !== null &&
            navigator.geolocation
        ) {
            navigator.geolocation.clearWatch(
                watchIdRef.current
            );

            watchIdRef.current = null;
        }
    }, []);

    // ==========================================
    // 3. DỪNG THEO DÕI GPS
    // ==========================================

    const stopTracking = useCallback(() => {
        // Vô hiệu hóa các callback GPS cũ.
        requestSessionRef.current += 1;

        // Dừng watchPosition.
        clearWatch();

        // Hủy phiên phát hiện lệch tuyến.
        resetRerouting();
    }, [
        clearWatch,
        resetRerouting,
    ]);

    // ==========================================
    // 4. BẮT ĐẦU DẪN ĐƯỜNG
    // ==========================================

    const startNavigation = useCallback(
        ({
            destination,
            onStarted,
            onError,
            onProgress,
            onLocationUpdate,
            onRouteGeometryChange,
        }: NavigationCallbacks) => {
            // ----------------------------------
            // Kiểm tra điều kiện
            // ----------------------------------

            if (!navigator.geolocation) {
                onNotification(
                    "error",
                    "Trình duyệt không hỗ trợ định vị."
                );

                onError();

                return;
            }

            if (!window.isSecureContext) {
                onNotification(
                    "error",
                    "GPS yêu cầu HTTPS hoặc localhost."
                );

                onError();

                return;
            }

            if (!map || !map.isStyleLoaded()) {
                onNotification(
                    "error",
                    "Bản đồ chưa sẵn sàng. Vui lòng thử lại."
                );

                onError();

                return;
            }

            if (!apiKey) {
                onNotification(
                    "error",
                    "Không tìm thấy Geoapify API Key."
                );

                onError();

                return;
            }

            // ----------------------------------
            // Hủy phiên dẫn đường trước đó
            // ----------------------------------

            stopTracking();

            const currentRequestSession =
                requestSessionRef.current;

            onNotification(
                "info",
                "Đang xác định vị trí hiện tại...",
                0
            );

            // ----------------------------------
            // Lấy vị trí GPS mới nhất
            // ----------------------------------

            navigator.geolocation.getCurrentPosition(
                async (position) => {
                    // Bỏ qua callback của phiên cũ.
                    if (
                        currentRequestSession !==
                        requestSessionRef.current
                    ) {
                        return;
                    }

                    try {
                        const {
                            latitude,
                            longitude,
                        } = position.coords;

                        onNotification(
                            "info",
                            "Đang tìm tuyến đường từ vị trí hiện tại...",
                            0
                        );

                        // ----------------------------------
                        // Tính tuyến đường GPS -> điểm đến
                        // ----------------------------------

                        const routeData = await fetchRoute(
                            {
                                lat: latitude,
                                lon: longitude,
                            },
                            {
                                lat: destination.lat,
                                lon: destination.lon,
                            },
                            apiKey
                        );

                        // Kiểm tra phiên sau khi API trả kết quả.
                        if (
                            currentRequestSession !==
                            requestSessionRef.current
                        ) {
                            return;
                        }

                        const routeFeature =
                            routeData.features?.[0];

                        if (!routeFeature?.geometry) {
                            throw new Error(
                                "Không tìm thấy tuyến đường từ vị trí hiện tại đến điểm đến."
                            );
                        }

                        const navigationGeometry: RouteGeometry =
                            routeFeature.geometry;

                        // Kiểm tra bản đồ.
                        if (!map.isStyleLoaded()) {
                            throw new Error(
                                "Bản đồ không còn sẵn sàng."
                            );
                        }

                        // ----------------------------------
                        // Vẽ tuyến đường mới
                        // ----------------------------------

                        clearRouteLayer(map);

                        addRouteLayer(
                            map,
                            navigationGeometry
                        );

                        // Căn bản đồ theo tuyến đường mới.
                        const coordinates =
                            navigationGeometry.type === "LineString"
                                ? navigationGeometry.coordinates
                                : navigationGeometry.coordinates.flat();

                        if (coordinates.length > 0) {
                            const lngs = coordinates.map(
                                (coordinate) => coordinate[0]
                            );

                            const lats = coordinates.map(
                                (coordinate) => coordinate[1]
                            );

                            map.fitBounds(
                                [
                                    [
                                        Math.min(...lngs),
                                        Math.min(...lats),
                                    ],
                                    [
                                        Math.max(...lngs),
                                        Math.max(...lats),
                                    ],
                                ],
                                {
                                    padding: 100,
                                    maxZoom: 15,
                                    duration: 1000,
                                }
                            );
                        }

                        // ----------------------------------
                        // Khởi tạo phiên rerouting
                        // ----------------------------------

                        const navigationSession =
                            beginRerouting(
                                navigationGeometry,
                                destination,
                                onRouteGeometryChange
                            );

                        // Đồng bộ geometry với MapView.
                        onRouteGeometryChange(
                            navigationGeometry
                        );

                        // ----------------------------------
                        // Bắt đầu theo dõi GPS liên tục
                        // ----------------------------------

                        let hasStarted = false;

                        const watchId =
                            navigator.geolocation.watchPosition(
                                (updatedPosition) => {
                                    // Không xử lý GPS từ phiên cũ.
                                    if (
                                        currentRequestSession !==
                                        requestSessionRef.current
                                    ) {
                                        return;
                                    }

                                    const {
                                        latitude: currentLatitude,
                                        longitude: currentLongitude,
                                        heading,
                                        accuracy,
                                    } = updatedPosition.coords;

                                    // Cập nhật vị trí người dùng.
                                    updateUserLocation(
                                        currentLongitude,
                                        currentLatitude,
                                        heading !== null &&
                                            Number.isFinite(heading)
                                            ? heading
                                            : null
                                    );

                                    onLocationUpdate?.({
                                        lat: currentLatitude,
                                        lon: currentLongitude,
                                    });

                                    // Kiểm tra tiến độ và phát hiện lệch tuyến.
                                    const progress = checkPosition(
                                        currentLongitude,
                                        currentLatitude,
                                        accuracy,
                                        navigationSession
                                    );

                                    if (progress) {
                                        onProgress?.(progress);
                                    }

                                    // Thông báo bắt đầu dẫn đường
                                    // khi nhận được GPS đầu tiên.
                                    if (!hasStarted) {
                                        hasStarted = true;

                                        onStarted();

                                        onNotification(
                                            "success",
                                            "Đã bắt đầu dẫn đường từ vị trí hiện tại.",
                                            3000
                                        );
                                    }
                                },
                                (error) => {
                                    // Bỏ qua lỗi từ phiên cũ.
                                    if (
                                        currentRequestSession !==
                                        requestSessionRef.current
                                    ) {
                                        return;
                                    }

                                    clearWatch();

                                    resetRerouting();

                                    onError();

                                    let message =
                                        "Không thể theo dõi vị trí hiện tại.";

                                    switch (error.code) {
                                        case error.PERMISSION_DENIED:
                                            message =
                                                "Bạn chưa cấp quyền truy cập vị trí.";
                                            break;

                                        case error.POSITION_UNAVAILABLE:
                                            message =
                                                "Không xác định được vị trí GPS.";
                                            break;

                                        case error.TIMEOUT:
                                            message =
                                                "Không nhận được vị trí GPS trong thời gian cho phép.";
                                            break;
                                    }

                                    onNotification(
                                        "error",
                                        message
                                    );
                                },
                                {
                                    enableHighAccuracy: true,
                                    maximumAge: 1000,
                                    timeout: 20000,
                                }
                            );

                        // ----------------------------------
                        // Lưu watch ID
                        // ----------------------------------

                        if (
                            currentRequestSession ===
                            requestSessionRef.current
                        ) {
                            watchIdRef.current = watchId;
                        } else {
                            navigator.geolocation.clearWatch(
                                watchId
                            );
                        }
                    } catch (error) {
                        // Không xử lý lỗi của phiên cũ.
                        if (
                            currentRequestSession !==
                            requestSessionRef.current
                        ) {
                            return;
                        }

                        resetRerouting();

                        onError();

                        onNotification(
                            "error",
                            error instanceof Error
                                ? error.message
                                : "Không thể bắt đầu dẫn đường."
                        );
                    }
                },
                (error) => {
                    // Bỏ qua callback GPS của phiên cũ.
                    if (
                        currentRequestSession !==
                        requestSessionRef.current
                    ) {
                        return;
                    }

                    resetRerouting();

                    onError();

                    let message =
                        "Không thể lấy vị trí GPS hiện tại.";

                    switch (error.code) {
                        case error.PERMISSION_DENIED:
                            message =
                                "Bạn chưa cấp quyền truy cập vị trí. Vui lòng cho phép trình duyệt sử dụng vị trí.";
                            break;

                        case error.POSITION_UNAVAILABLE:
                            message =
                                "Không xác định được vị trí hiện tại.";
                            break;

                        case error.TIMEOUT:
                            message =
                                "Yêu cầu định vị quá thời gian. Vui lòng thử lại.";
                            break;
                    }

                    onNotification(
                        "error",
                        message
                    );
                },
                {
                    enableHighAccuracy: true,
                    timeout: 20000,
                    maximumAge: 0,
                }
            );
        },
        [
            map,
            apiKey,
            updateUserLocation,
            beginRerouting,
            checkPosition,
            resetRerouting,
            onNotification,
            stopTracking,
            clearWatch,
        ]
    );

    // ==========================================
    // 5. KẾT THÚC DẪN ĐƯỜNG
    // ==========================================

    const stopNavigation = useCallback(() => {
        // Dừng GPS và hủy phiên rerouting.
        stopTracking();

        // Đưa góc nghiêng bản đồ về mặc định.
        if (map && map.isStyleLoaded()) {
            map.easeTo({
                pitch: 0,
                duration: 800,
            });
        }
    }, [
        map,
        stopTracking,
    ]);

    // ==========================================
    // 6. DỌN DẸP KHI COMPONENT BỊ HỦY
    // ==========================================

    useEffect(() => {
        return () => {
            stopTracking();
        };
    }, [
        stopTracking,
    ]);

    // ==========================================
    // 7. EXPORT
    // ==========================================

    return {
        startNavigation,
        stopNavigation,
        stopTracking,
    };
}
