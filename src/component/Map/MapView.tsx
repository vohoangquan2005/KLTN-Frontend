"use client";

import {
    useCallback,
    useEffect,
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

import MapSidebar, {
    type SidebarTab,
} from "./panels/MapSidebar";

import StationInfoPanel from "./panels/StationInfoPanel";
import { useMap } from "./hooks/useMap";

import LocationSearch from "./controls/LocationSearch";
import CurrentLocationButton from "./controls/CurrentLocationButton";
import NearbyStationsButton from "./controls/NearbyStationsButton";
import RoutePlanner from "./controls/RoutePlanner";
import StationSearch from "@/src/component/Map/controls/StationSearch";
import PowerFilter from "@/src/component/Map/controls/PowerFilter";

export default function MapView() {
    const [activeTab, setActiveTab] =
        useState<SidebarTab | null>("area");

    const [activeFilters, setActiveFilters] = useState<
        Partial<Record<SidebarTab, boolean>>
    >({});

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

    // Tọa độ GPS trực tiếp khi dẫn đường
    const [navigationPosition, setNavigationPosition] =
        useState<{ lat: number; lon: number } | null>(null);

    // ==========================================
    // 1. QUẢN LÝ SIDEBAR & TRẠNG THÁI BỘ LỌC
    // ==========================================

    const handleSelectTab = useCallback((tab: SidebarTab) => {
        setActiveTab((current) => (current === tab ? null : tab));
    }, []);

    const handleClosePanel = useCallback(() => {
        setActiveTab(null);
    }, []);

    const setFilterActive = useCallback(
        (tab: SidebarTab, active: boolean) => {
            setActiveFilters((prev) => {
                if (Boolean(prev[tab]) === active) return prev;
                return {
                    ...prev,
                    [tab]: active,
                };
            });
        },
        []
    );

    const handleAreaFilterChange = useCallback(
        (active: boolean) => setFilterActive("area", active),
        [setFilterActive]
    );

    const handlePowerFilterChange = useCallback(
        (active: boolean) => setFilterActive("power", active),
        [setFilterActive]
    );

    const handleNearbyFilterChange = useCallback(
        (active: boolean) => setFilterActive("nearby", active),
        [setFilterActive]
    );

    const handleRouteActiveChange = useCallback(
        (active: boolean) => setFilterActive("route", active),
        [setFilterActive]
    );

    // ==========================================
    // 2. QUẢN LÝ TRẠM SẠC ĐƯỢC CHỌN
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
    // 3. QUẢN LÝ VỊ TRÍ NGƯỜI DÙNG
    // ==========================================

    const handleLocationFound = useCallback(
        (location: CurrentLocation) => {
            setCurrentLocation(location);
        },
        []
    );

    // ==========================================
    // 4. QUẢN LÝ THÔNG BÁO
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
    // 5. NHẬN GEOMETRY TỪ ROUTE PLANNER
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
    // 6. NHẬN ĐIỂM ĐẾN
    // ==========================================

    const handleDestinationChange = useCallback(
        (destination: NavigationDestination | null) => {
            setNavigationDestination(destination);
        },
        []
    );

    // ==========================================
    // 7. KHỞI TẠO BẢN ĐỒ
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

    // Đồng bộ kích thước bản đồ khi đóng/mở sidebar
    useEffect(() => {
        if (!mapInstance) return;

        const timer = setTimeout(() => {
            mapInstance.resize();
        }, 220);

        return () => clearTimeout(timer);
    }, [activeTab, mapInstance]);

    // ==========================================
    // 8. CHỌN TRẠM SẠC
    // ==========================================

    const handleNearbyStationSelect = useCallback(
        (station: StationFeature) => {
            setSelectedStation(station);
            selectStationOnMap(station);
        },
        [selectStationOnMap]
    );

    const handleStationSearchSelect = useCallback(
        (station: StationFeature) => {
            handleNearbyStationSelect(station);

            mapInstance?.flyTo({
                center: station.geometry.coordinates,
                zoom: 16,
                speed: 1.2,
                essential: true,
            });
        },
        [handleNearbyStationSelect, mapInstance]
    );

    const handleCloseStationInfo = useCallback(() => {
        setSelectedStation(null);
        selectStationOnMap(null);
    }, [selectStationOnMap]);

    // ==========================================
    // 9. BẮT ĐẦU DẪN ĐƯỜNG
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
                setNavigationPosition(null);
            },

            onProgress: (progress) => {
                setNavigationProgress(progress);
            },

            onLocationUpdate: (position) => {
                setNavigationPosition(position);
            },
        });
    }, [
        routeGeometry,
        navigationDestination,
        startNavigation,
        handleNotification,
    ]);

    // ==========================================
    // 10. DỪNG DẪN ĐƯỜNG
    // ==========================================

    const handleStopNavigation = useCallback(() => {
        stopNavigation();

        setNavigationActive(false);
        setNavigationProgress(null);
        setNavigationPosition(null);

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
    // 11. HIỂN THỊ NỘI DUNG TỪNG TRANG TRONG SIDEBAR
    // ==========================================

    const renderSidebarPanel = (tab: SidebarTab) => {
        switch (tab) {
            case "area":
                return (
                    <LocationSearch
                        map={mapInstance}
                        onStationSelect={handleNearbyStationSelect}
                        onNotification={handleNotification}
                        onFilterChange={handleAreaFilterChange}
                    />
                );

            case "station":
                return (
                    <StationSearch
                        onStationSelect={handleStationSearchSelect}
                    />
                );

            case "power":
                return (
                    <PowerFilter
                        map={mapInstance}
                        onStationSelect={handleNearbyStationSelect}
                        onNotification={handleNotification}
                        onFilterChange={handlePowerFilterChange}
                    />
                );

            case "nearby":
                return (
                    <NearbyStationsButton
                        map={mapInstance}
                        location={currentLocation}
                        onStationSelect={handleNearbyStationSelect}
                        onNotification={handleNotification}
                        onFilterChange={handleNearbyFilterChange}
                    />
                );

            case "route":
                return (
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
                        navigationPosition={navigationPosition}
                        navigationRouteGeometry={routeGeometry}
                        onRouteActiveChange={handleRouteActiveChange}
                    />
                );
        }
    };

    // ==========================================
    // 12. GIAO DIỆN
    // ==========================================

    return (
        <div className="flex h-screen w-full overflow-hidden">
            {/* Sidebar điều khiển chức năng */}
            <MapSidebar
                activeTab={activeTab}
                onSelectTab={handleSelectTab}
                onClosePanel={handleClosePanel}
                activeFilters={activeFilters}
                renderPanel={renderSidebarPanel}
            />

            {/* Khu vực bản đồ */}
            <div className="relative h-full flex-1 overflow-hidden">
                {/* Bản đồ */}
                <div
                    ref={mapContainer}
                    className="h-full w-full"
                    style={{ minHeight: "500px" }}
                />

                {/* Nút định vị vị trí hiện tại */}
                <CurrentLocationButton
                    map={mapInstance}
                    onLocationFound={handleLocationFound}
                    onNotification={handleNotification}
                />

                {/* Thông tin chi tiết trạm sạc */}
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
        </div>
    );
}
