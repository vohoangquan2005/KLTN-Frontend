"use client";

import {
    useCallback,
    useEffect,
    useRef,
    useState,
} from "react";

import type { StationFeature } from "@/src/types/station";
import type {
    CurrentLocation,
    GeoapifyResponse,
    LocationResult,
} from "@/src/types/location";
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

import type {
    ParsedVoiceCommand,
    VoiceCommandExecutionResult,
} from "@/src/types/voice";

import LocationSearch, {
    type LocationSearchRef,
} from "./controls/LocationSearch";
import CurrentLocationButton, {
    type CurrentLocationButtonRef,
} from "./controls/CurrentLocationButton";
import NearbyStationsButton, {
    type NearbyStationsButtonRef,
} from "./controls/NearbyStationsButton";
import RoutePlanner, {
    type RoutePlannerRef,
} from "./controls/RoutePlanner";
import StationSearch from "@/src/component/Map/controls/StationSearch";
import PowerFilter, {
    type PowerFilterRef,
} from "@/src/component/Map/controls/PowerFilter";
import VoiceControl from "@/src/component/Map/controls/VoiceControl";
import { restoreAllStations } from "./layers/StationLayer";
import { setStationLayerFilter } from "./layers/StationFilter";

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

    // Refs kết nối điều khiển giọng nói tới các chức năng hiện có
    const locationSearchRef = useRef<LocationSearchRef | null>(null);
    const powerFilterRef = useRef<PowerFilterRef | null>(null);
    const nearbyStationsRef = useRef<NearbyStationsButtonRef | null>(null);
    const routePlannerRef = useRef<RoutePlannerRef | null>(null);
    const currentLocationRef = useRef<CurrentLocationButtonRef | null>(null);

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

    const handleVoiceListeningChange = useCallback(
        (listening: boolean) => setFilterActive("voice", listening),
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
    // 10B. XỬ LÝ CÂU LỆNH GIỌNG NÓI
    // ==========================================

    const handleExecuteVoiceCommand = useCallback(
        async (
            command: ParsedVoiceCommand
        ): Promise<VoiceCommandExecutionResult> => {
            switch (command.type) {
                case "FIND_NEARBY": {
                    setActiveTab("nearby");

                    if (!currentLocation) {
                        const message =
                            "Vui lòng xác định vị trí hiện tại trước khi tìm trạm sạc gần tôi.";
                        handleNotification("warning", message, 4000);
                        return { success: false, message };
                    }

                    await nearbyStationsRef.current?.searchNearby();
                    return {
                        success: true,
                        message: "Đã thực hiện tìm trạm sạc gần vị trí hiện tại.",
                    };
                }

                case "SHOW_ALL_STATIONS": {
                    locationSearchRef.current?.clearFilter(true);
                    powerFilterRef.current?.clearFilter(true);
                    nearbyStationsRef.current?.clearFilter(true);

                    if (mapInstance) {
                        restoreAllStations(mapInstance);
                        setStationLayerFilter(mapInstance, "route", null);
                    }

                    const message = "Đã hiển thị lại toàn bộ trạm sạc.";
                    handleNotification("success", message, 3000);
                    return { success: true, message };
                }

                case "LOCATE_ME": {
                    currentLocationRef.current?.locate();
                    return {
                        success: true,
                        message: "Đang xác định vị trí hiện tại của bạn.",
                    };
                }

                case "CLEAR_ROUTE": {
                    if (!routeGeometry) {
                        const message =
                            "Hiện không có tuyến đường nào đang hiển thị trên bản đồ.";
                        handleNotification("info", message, 3000);
                        return { success: true, message };
                    }

                    routePlannerRef.current?.clearRoute();
                    const message = "Đã xóa tuyến đường trên bản đồ.";
                    handleNotification("success", message, 3000);
                    return { success: true, message };
                }

                case "FIND_ROUTE": {
                    const apiKey =
                        process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY || "";

                    if (!apiKey) {
                        const message = "Không tìm thấy Geoapify API Key.";
                        handleNotification("error", message, 4000);
                        return { success: false, message };
                    }

                    if (!command.destinationQuery) {
                        const message =
                            "Vui lòng nói rõ điểm đến. Ví dụ: Chỉ đường đến Đà Nẵng.";
                        handleNotification("warning", message, 4000);
                        return { success: false, message };
                    }

                    setActiveTab("route");

                    const geocodeOne = async (
                        query: string
                    ): Promise<LocationResult | null> => {
                        const params = new URLSearchParams({
                            text: query,
                            format: "json",
                            filter: "countrycode:vn",
                            lang: "vi",
                            limit: "1",
                            apiKey,
                        });
                        const response = await fetch(
                            `https://api.geoapify.com/v1/geocode/autocomplete?${params.toString()}`
                        );
                        if (!response.ok) {
                            throw new Error(
                                `Không thể tìm địa điểm "${query}".`
                            );
                        }
                        const data =
                            (await response.json()) as GeoapifyResponse;
                        return data.results?.[0] ?? null;
                    };

                    let originPlace: LocationResult | null = null;

                    if (command.originQuery) {
                        originPlace = await geocodeOne(command.originQuery);
                        if (!originPlace) {
                            const message = `Không tìm thấy điểm xuất phát "${command.originQuery}".`;
                            handleNotification("warning", message, 4000);
                            return { success: false, message };
                        }
                    } else if (currentLocation) {
                        originPlace = {
                            formatted: "Vị trí hiện tại của tôi",
                            lat: currentLocation.latitude,
                            lon: currentLocation.longitude,
                        };
                    } else {
                        const message =
                            "Vui lòng xác định vị trí hiện tại trước hoặc nói rõ cả điểm đi (ví dụ: Tìm đường từ Quận 1 đến Thủ Đức).";
                        handleNotification("warning", message, 5000);
                        return { success: false, message };
                    }

                    const destinationPlace = await geocodeOne(
                        command.destinationQuery
                    );
                    if (!destinationPlace) {
                        const message = `Không tìm thấy điểm đến "${command.destinationQuery}".`;
                        handleNotification("warning", message, 4000);
                        return { success: false, message };
                    }

                    await routePlannerRef.current?.findRouteByPlaces(
                        originPlace,
                        destinationPlace
                    );

                    return {
                        success: true,
                        message: `Đang tìm tuyến đường từ "${originPlace.address_line1 || originPlace.formatted}" đến "${destinationPlace.address_line1 || destinationPlace.formatted}".`,
                    };
                }

                case "FIND_ROUTE_MISSING": {
                    const message =
                        "Vui lòng nói rõ điểm đến. Ví dụ: Chỉ đường đến Đà Nẵng hoặc Tìm đường từ Quận 1 đến Thủ Đức.";
                    handleNotification("warning", message, 4000);
                    return { success: false, message };
                }

                case "FILTER_POWER": {
                    if (!command.powerKw) {
                        const message =
                            "Vui lòng nói rõ mức công suất. Ví dụ: Lọc trạm sạc 120 kW.";
                        handleNotification("warning", message, 4000);
                        return { success: false, message };
                    }

                    setActiveTab("power");
                    await powerFilterRef.current?.filterByPower(
                        command.powerKw
                    );
                    return {
                        success: true,
                        message: `Đã thực hiện lọc trạm sạc công suất ${command.powerKw} kW.`,
                    };
                }

                case "FILTER_POWER_MISSING": {
                    const message =
                        "Vui lòng nói rõ mức công suất. Ví dụ: Lọc trạm sạc 120 kW.";
                    handleNotification("warning", message, 4000);
                    return { success: false, message };
                }

                default: {
                    const message =
                        "Không nhận diện được câu lệnh. Vui lòng thử lại.";
                    handleNotification("warning", message, 4000);
                    return { success: false, message };
                }
            }
        },
        [currentLocation, mapInstance, routeGeometry, handleNotification]
    );

    // ==========================================
    // 11. HIỂN THỊ NỘI DUNG TỪNG TRANG TRONG SIDEBAR
    // ==========================================

    const renderSidebarPanel = (tab: SidebarTab) => {
        switch (tab) {
            case "area":
                return (
                    <LocationSearch
                        ref={locationSearchRef}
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
                        ref={powerFilterRef}
                        map={mapInstance}
                        onStationSelect={handleNearbyStationSelect}
                        onNotification={handleNotification}
                        onFilterChange={handlePowerFilterChange}
                    />
                );

            case "nearby":
                return (
                    <NearbyStationsButton
                        ref={nearbyStationsRef}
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
                        ref={routePlannerRef}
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

            case "voice":
                return (
                    <VoiceControl
                        onExecuteCommand={handleExecuteVoiceCommand}
                        onNotification={handleNotification}
                        onListeningChange={handleVoiceListeningChange}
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
                    ref={currentLocationRef}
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
