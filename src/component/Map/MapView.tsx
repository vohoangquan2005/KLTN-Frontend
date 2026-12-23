
"use client";

import {
    useCallback,
    useState,
} from "react";

import type { StationFeature } from "@/src/types/station";
import type { CurrentLocation } from "@/src/types/location";
import type { RouteGeometry } from "@/src/types/route";

import type {
    NavigationDestination,
} from "@/src/types/navigation";

import type {
    NavigationProgress,
} from "./utils/NavigationUtils";

import Notification, {
    type NotificationType,
} from "@/src/component/common/Notification";

import StationInfoPanel from "./panels/StationInfoPanel";
import { useMap } from "./hooks/useMap";

import LocationSearch from "./controls/LocationSearch";
import CurrentLocationButton from "./controls/CurrentLocationButton";
import NearbyStationsButton from "./controls/NearbyStationsButton";
import RoutePlanner from "./controls/RoutePlanner";
import StationSearch from "@/src/component/Map/controls/StationSearch";

export default function MapView() {
    const [notification, setNotification] = useState<{
        type: NotificationType;
        message: string;
        duration?: number;
    } | null>(null);

    const [selectedStation, setSelectedStation] =
        useState<StationFeature | null>(null);

    const [currentLocation, setCurrentLocation] =
        useState<CurrentLocation | null>(null);

    // Trạng thái dẫn đường
    const [navigationActive, setNavigationActive] =
        useState(false);

    // Hình học tuyến đường hiện tại
    const [routeGeometry, setRouteGeometry] =
        useState<RouteGeometry | null>(null);

    // Tọa độ điểm đến đã chọn
    const [navigationDestination, setNavigationDestination] =
        useState<NavigationDestination | null>(null);

    // Tiến trình di chuyển trên tuyến đường
    const [navigationProgress, setNavigationProgress] =
        useState<NavigationProgress | null>(null);

    // ==========================================
    // 1. QUẢN LÝ TRẠM SẠC ĐƯỢC CHỌN
    // ==========================================

    const handleStationSelect = useCallback(
        (station: StationFeature) => {
            setSelectedStation(station);
        },
        []
    );

    const handleClearSelection = useCallback(() => {
        setSelectedStation(null);
    }, []);

    // ==========================================
    // 2. QUẢN LÝ VỊ TRÍ NGƯỜI DÙNG
    // ==========================================

    const handleLocationFound = useCallback(
        (location: CurrentLocation) => {
            setCurrentLocation(location);
        },
        []
    );

    // ==========================================
    // 3. QUẢN LÝ THÔNG BÁO
    // ==========================================

    const handleNotification = useCallback(
        (
            type: NotificationType,
            message: string,
            duration?: number
        ) => {
            setNotification({
                type,
                message,
                duration,
            });
        },
        []
    );

    // ==========================================
    // 4. NHẬN GEOMETRY TỪ ROUTE PLANNER
    // ==========================================

    const handleRouteGeometryChange = useCallback(
        (geometry: RouteGeometry | null) => {
            setRouteGeometry(geometry);

            if (!geometry) {
                setNavigationProgress(null);
            }
        },
        []
    );

    // ==========================================
    // 5. NHẬN ĐIỂM ĐẾN
    // ==========================================

    const handleDestinationChange = useCallback(
        (destination: NavigationDestination | null) => {
            setNavigationDestination(destination);
        },
        []
    );

    // ==========================================
    // 6. KHỞI TẠO BẢN ĐỒ
    // ==========================================

    const {
        mapContainer,
        mapInstance,
        selectStationOnMap,
        startNavigation,
        stopNavigation,
    } = useMap({
        onStationSelect: handleStationSelect,
        onClearSelection: handleClearSelection,
        onNotification: handleNotification,
    });

    // ==========================================
    // 7. CHỌN TRẠM SẠC
    // ==========================================

    const handleNearbyStationSelect = useCallback(
        (station: StationFeature) => {
            setSelectedStation(station);
            selectStationOnMap(station);
        },
        [selectStationOnMap]
    );

    const handleCloseStationInfo = useCallback(() => {
        setSelectedStation(null);
        selectStationOnMap(null);
    }, [selectStationOnMap]);

    // ==========================================
    // 8. BẮT ĐẦU DẪN ĐƯỜNG
    // ==========================================

    const handleStartNavigation = useCallback(() => {
        if (!routeGeometry) {
            handleNotification(
                "warning",
                "Vui lòng tìm tuyến đường trước khi bắt đầu dẫn đường.",
                3000
            );
            return;
        }

        if (!navigationDestination) {
            handleNotification(
                "warning",
                "Không xác định được điểm đến. Vui lòng chọn lại điểm đến.",
                3000
            );
            return;
        }

        startNavigation({
            destination: navigationDestination,

            // Nhận tuyến đường từ GPS mới
            // hoặc tuyến đường được tự động tìm lại
            onRouteGeometryChange: (geometry) => {
                setRouteGeometry(geometry);
                setNavigationProgress(null);
            },

            onStarted: () => {
                setNavigationActive(true);
            },

            onError: () => {
                setNavigationActive(false);
                setNavigationProgress(null);
            },

            onProgress: (progress) => {
                setNavigationProgress(progress);
            },
        });
    }, [
        routeGeometry,
        navigationDestination,
        startNavigation,
        handleNotification,
    ]);

    // ==========================================
    // 9. DỪNG DẪN ĐƯỜNG
    // ==========================================

    const handleStopNavigation = useCallback(() => {
        stopNavigation();

        setNavigationActive(false);
        setNavigationProgress(null);

        handleNotification(
            "info",
            "Đã kết thúc dẫn đường.",
            3000
        );
    }, [
        stopNavigation,
        handleNotification,
    ]);

    // ==========================================
    // 10. GIAO DIỆN
    // ==========================================

    return (
        <div className="relative h-screen w-full overflow-hidden">

            {/* Bản đồ */}
            <div
                ref={mapContainer}
                className="h-full w-full"
                style={{ minHeight: "500px" }}
            />

            {/* Tìm kiếm địa điểm */}
            <LocationSearch map={mapInstance} />

            <StationSearch
                onStationSelect={(station) => {
                    handleNearbyStationSelect(station);

                    mapInstance?.flyTo({
                        center: station.geometry.coordinates,
                        zoom: 16,
                        speed: 1.2,
                        essential: true,
                    });
                }}
            />

            {/* Lập kế hoạch tuyến đường */}
            <RoutePlanner
                map={mapInstance}
                onStationSelect={handleNearbyStationSelect}
                onNotification={handleNotification}
                navigationActive={navigationActive}
                onStartNavigation={handleStartNavigation}
                onStopNavigation={handleStopNavigation}
                onRouteGeometryChange={handleRouteGeometryChange}
                onDestinationChange={handleDestinationChange}
                navigationProgress={navigationProgress}

                // Truyền geometry mới xuống RoutePlanner
                navigationRouteGeometry={routeGeometry}
            />

            {/* Nút định vị */}
            <CurrentLocationButton
                map={mapInstance}
                onLocationFound={handleLocationFound}
                onNotification={handleNotification}
            />

            {/* Trạm sạc gần vị trí hiện tại */}
            <NearbyStationsButton
                map={mapInstance}
                location={currentLocation}
                onStationSelect={handleNearbyStationSelect}
                onNotification={handleNotification}
            />

            {/* Thông tin trạm sạc */}
            {selectedStation && (
                <StationInfoPanel
                    station={selectedStation}
                    onClose={handleCloseStationInfo}
                />
            )}

            {/* Thông báo */}
            {notification && (
                <Notification
                    type={notification.type}
                    message={notification.message}
                    onClose={() => setNotification(null)}
                    duration={notification.duration}
                />
            )}
        </div>
    );
}
