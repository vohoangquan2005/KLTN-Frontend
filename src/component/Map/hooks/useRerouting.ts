
// Phát hiện lệch tuyến đường và tự động tìm tuyến mới.

import {
    useCallback,
    useRef,
} from "react";

import type {
    Map as MapLibreMap,
} from "maplibre-gl";

import type {
    RouteGeometry,
} from "@/src/types/route";

import type {
    NavigationDestination,
} from "@/src/types/navigation";

import {
    fetchRoute,
} from "@/src/component/Map/service/RouteService";

import {
    addRouteLayer,
    clearRouteLayer,
} from "@/src/component/Map/layers/RouteLayer";

import {
    calculateNavigationProgress,
} from "@/src/component/Map/utils/NavigationUtils";

// Khoảng cách lệch tuyến tối thiểu (mét).
const OFF_ROUTE_THRESHOLD = 50;

// Số lần liên tiếp lệch tuyến để xác nhận.
const OFF_ROUTE_CONFIRMATIONS = 3;

// Thời gian chờ giữa hai lần tìm lại đường.
const REROUTE_COOLDOWN = 15000;

// Độ chính xác GPS tối đa được chấp nhận (mét).
const MAX_ACCEPTED_GPS_ACCURACY = 50;

function isValidRouteGeometry(geometry: RouteGeometry | undefined): geometry is RouteGeometry {
    if (!geometry) return false;
    const lines = geometry.type === "LineString"
        ? [geometry.coordinates]
        : geometry.type === "MultiLineString"
            ? geometry.coordinates
            : [];
    return lines.some((line) => Array.isArray(line) && line.length >= 2 && line.every((point) =>
        Array.isArray(point) && Number.isFinite(point[0]) && Number.isFinite(point[1]) &&
        point[0] >= -180 && point[0] <= 180 && point[1] >= -90 && point[1] <= 90
    ));
}

interface UseReroutingOptions {
    map: MapLibreMap | null;
    apiKey: string;

    onNotification: (
        type: "success" | "error" | "warning" | "info",
        message: string,
        duration?: number
    ) => void;
}

export function useRerouting({
    map,
    apiKey,
    onNotification,
}: UseReroutingOptions) {
    // ==========================================
    // 1. REFS QUẢN LÝ TUYẾN ĐƯỜNG
    // ==========================================

    const routeGeometryRef =
        useRef<RouteGeometry | null>(null);

    const destinationRef =
        useRef<NavigationDestination | null>(null);

    const onRouteGeometryChangeRef = useRef<
        ((geometry: RouteGeometry) => void) | null
    >(null);

    // ==========================================
    // 2. REFS QUẢN LÝ TRẠNG THÁI REROUTING
    // ==========================================

    const offRouteCountRef = useRef(0);

    const reroutingRef = useRef(false);

    const lastRerouteAtRef = useRef(0);

    // Mỗi lần bắt đầu hoặc kết thúc dẫn đường
    // sẽ tạo một session mới.
    const sessionRef = useRef(0);

    // ==========================================
    // 3. KHỞI TẠO PHIÊN DẪN ĐƯỜNG
    // ==========================================

    const beginRerouting = useCallback((
        geometry: RouteGeometry,
        destination: NavigationDestination,
        onRouteGeometryChange: (
            geometry: RouteGeometry
        ) => void
    ) => {
        // Tạo phiên mới.
        sessionRef.current += 1;

        // Lưu geometry ban đầu.
        routeGeometryRef.current = geometry;

        // Lưu điểm đến cố định.
        destinationRef.current = destination;

        // Lưu callback cập nhật geometry.
        onRouteGeometryChangeRef.current =
            onRouteGeometryChange;

        // Đặt lại bộ đếm lệch tuyến.
        offRouteCountRef.current = 0;

        reroutingRef.current = false;

        // Cho phép reroute ngay khi xác nhận lệch tuyến.
        // Cooldown chỉ bắt đầu sau lần reroute đầu tiên.
        lastRerouteAtRef.current = 0;

        return sessionRef.current;
    }, []);

    // ==========================================
    // 4. ĐẶT LẠI TRẠNG THÁI
    // ==========================================

    const resetRerouting = useCallback(() => {
        // Vô hiệu hóa các yêu cầu đang chạy.
        sessionRef.current += 1;

        routeGeometryRef.current = null;

        destinationRef.current = null;

        onRouteGeometryChangeRef.current = null;

        offRouteCountRef.current = 0;

        reroutingRef.current = false;

        lastRerouteAtRef.current = 0;
    }, []);

    // ==========================================
    // 5. TÌM TUYẾN ĐƯỜNG MỚI
    // ==========================================

    const reroute = useCallback(async (
        longitude: number,
        latitude: number,
        session: number
    ) => {
        // Kiểm tra điều kiện trước khi tìm lại đường.
        if (
            reroutingRef.current ||
            !map ||
            !apiKey ||
            !destinationRef.current
        ) {
            return;
        }

        // Kiểm tra cooldown.
        const now = Date.now();

        if (
            now - lastRerouteAtRef.current <
            REROUTE_COOLDOWN
        ) {
            return;
        }

        // Đánh dấu đang tìm tuyến mới.
        reroutingRef.current = true;

        offRouteCountRef.current = 0;

        onNotification(
            "info",
            "Bạn đã đi lệch tuyến. Đang tìm đường mới..."
        );

        try {
            // Gọi Geoapify Routing API
            // từ vị trí GPS hiện tại đến điểm đến ban đầu.
            const response = await fetchRoute(
                {
                    lat: latitude,
                    lon: longitude,
                },
                destinationRef.current,
                apiKey
            );

            // Bỏ qua kết quả của phiên cũ.
            if (session !== sessionRef.current) {
                return;
            }

            const newGeometry =
                response.features?.[0]?.geometry as
                    | RouteGeometry
                    | undefined;

            if (!isValidRouteGeometry(newGeometry)) {
                throw new Error("Dữ liệu tuyến đường mới không hợp lệ.");
            }

            if (!map.isStyleLoaded()) {
                throw new Error(
                    "Bản đồ chưa sẵn sàng để cập nhật tuyến đường."
                );
            }

            // Xóa tuyến đường cũ.
            clearRouteLayer(map);

            // Vẽ tuyến đường mới.
            addRouteLayer(map, newGeometry);

            // Cập nhật geometry nội bộ.
            routeGeometryRef.current = newGeometry;

            // Đưa geometry mới về MapView.
            // MapView sẽ truyền geometry này xuống RoutePlanner.
            // useRoutePlanner sẽ gọi API tìm lại trạm sạc.
            onRouteGeometryChangeRef.current?.(
                newGeometry
            );

            // Ghi nhận thời điểm tìm đường thành công.
            lastRerouteAtRef.current = Date.now();

            onNotification(
                "success",
                "Đã cập nhật tuyến đường mới."
            );
        } catch (error) {
            // Không xử lý lỗi từ phiên dẫn đường cũ.
            if (session !== sessionRef.current) {
                return;
            }

            console.error(
                "Rerouting error:",
                error
            );

            // Tránh gọi API liên tục nếu tìm đường thất bại.
            lastRerouteAtRef.current = Date.now();

            onNotification(
                "error",
                error instanceof Error
                    ? error.message
                    : "Không thể tìm tuyến đường mới. Vui lòng thử lại."
            );
        } finally {
            // Chỉ cập nhật trạng thái của phiên hiện tại.
            if (session === sessionRef.current) {
                reroutingRef.current = false;
            }
        }
    }, [
        map,
        apiKey,
        onNotification,
    ]);

    // ==========================================
    // 6. KIỂM TRA VỊ TRÍ GPS
    // ==========================================

    const checkPosition = useCallback((
        longitude: number,
        latitude: number,
        accuracy: number,
        session: number
    ) => {
        // Kiểm tra phiên dẫn đường.
        if (
            session !== sessionRef.current ||
            !routeGeometryRef.current ||
            reroutingRef.current
        ) {
            return null;
        }

        // Không sử dụng GPS có độ chính xác quá thấp.
        if (
            !Number.isFinite(accuracy) ||
            accuracy > MAX_ACCEPTED_GPS_ACCURACY
        ) {
            offRouteCountRef.current = 0;

            return null;
        }

        // Tính tiến độ di chuyển trên tuyến đường.
        const progress = calculateNavigationProgress(
            routeGeometryRef.current,
            longitude,
            latitude
        );

        if (!progress) {
            return null;
        }

        // Kiểm tra khoảng cách từ vị trí GPS
        // đến tuyến đường hiện tại.
        if (
            progress.distanceFromRoute >
            OFF_ROUTE_THRESHOLD
        ) {
            offRouteCountRef.current += 1;
        } else {
            offRouteCountRef.current = 0;
        }

        // Xác nhận đi lệch tuyến.
        if (
            offRouteCountRef.current >=
            OFF_ROUTE_CONFIRMATIONS
        ) {
            void reroute(
                longitude,
                latitude,
                session
            );
        }

        return progress;
    }, [
        reroute,
    ]);

    // ==========================================
    // 7. EXPORT CÁC HÀM
    // ==========================================

    return {
        beginRerouting,
        checkPosition,
        resetRerouting,
    };
}
