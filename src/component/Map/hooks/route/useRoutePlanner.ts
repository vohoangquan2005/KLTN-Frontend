
// Lập kế hoạch tuyến đường, tìm trạm sạc dọc tuyến
// và đồng bộ danh sách trạm khi tuyến đường thay đổi.

import {
    useCallback,
    useEffect,
    useRef,
    useState,
} from "react";

import type {
    Map as MapLibreMap,
    LngLatBoundsLike,
} from "maplibre-gl";

import type {
    LocationResult,
} from "@/src/types/location";

import type {
    StationFeature,
} from "@/src/types/station";

import type {
    RouteGeometry,
    RouteInfo,
    RoutePosition,
} from "@/src/types/route";

import type {
    RoutePlannerProps,
} from "@/src/types/navigation";

import {
    fetchRoute,
    fetchStationsAlongRoute,
} from "@/src/component/Map/service/RouteService";

import {
    usePlaceSuggestions,
} from "@/src/component/Map/hooks/route/usePlaceSuggestion";

import {
    addRouteLayer,
    clearRouteLayer,
} from "../../layers/RouteLayer";

const STATIONS_LAYER_ID = "stations-layer";

interface UseRoutePlannerProps {
    map: MapLibreMap | null;
    onStationSelect: RoutePlannerProps["onStationSelect"];
    onNotification: RoutePlannerProps["onNotification"];
    navigationActive: boolean;
    onStopNavigation: () => void;
    navigationRouteGeometry: RouteGeometry | null;
}

interface NavigationStationSync {
    geometry: RouteGeometry;
    radius: number;
}

export function useRoutePlanner({
    map,
    onStationSelect,
    onNotification,
    navigationActive,
    onStopNavigation,
    navigationRouteGeometry,
}: UseRoutePlannerProps) {
    const apiKey =
        process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY || "";

    // ==========================================
    // 1. STATE
    // ==========================================

    const [originQuery, setOriginQuery] = useState("");
    const [destinationQuery, setDestinationQuery] = useState("");

    const [origin, setOrigin] =
        useState<LocationResult | null>(null);

    const [destination, setDestination] =
        useState<LocationResult | null>(null);

    const [activeInput, setActiveInput] = useState<
        "origin" | "destination" | null
    >(null);

    const [radius, setRadius] = useState(5000);

    const [loadingRoute, setLoadingRoute] = useState(false);
    const [loadingStations, setLoadingStations] = useState(false);

    const [loadingCurrentLocation, setLoadingCurrentLocation] =
        useState(false);

    const [stations, setStations] = useState<StationFeature[]>([]);

    const [routeInfo, setRouteInfo] =
        useState<RouteInfo | null>(null);

    const [routeGeometry, setRouteGeometry] =
        useState<RouteGeometry | null>(null);

    // ==========================================
    // 2. REFS QUẢN LÝ YÊU CẦU
    // ==========================================

    // ID của yêu cầu tìm trạm hiện tại.
    // Dùng để bỏ qua kết quả của yêu cầu cũ.
    const stationRequestIdRef = useRef(0);

    // Ghi nhận geometry và bán kính đã đồng bộ gần nhất.
    // Giúp tránh gọi API trùng lặp.
    const lastNavigationStationSyncRef =
        useRef<NavigationStationSync | null>(null);

    // Tránh yêu cầu GPS tự động nhiều lần.
    const hasRequestedInitialLocation = useRef(false);

    // ==========================================
    // 3. HÀM LỌC TRẠM SẠC TRÊN BẢN ĐỒ
    // ==========================================

    const applyStationFilter = useCallback(
        (stationList: StationFeature[]) => {
            if (!map || !map.isStyleLoaded()) {
                return;
            }

            if (!map.getLayer(STATIONS_LAYER_ID)) {
                return;
            }

            const stationIds = stationList.map(
                (station) => station.properties.id
            );

            map.setFilter(STATIONS_LAYER_ID, [
                "in",
                ["get", "id"],
                ["literal", stationIds],
            ]);
        },
        [map]
    );

    // ==========================================
    // 4. AUTOCOMPLETE
    // ==========================================

    const originSuggestions = usePlaceSuggestions(
        originQuery,
        apiKey
    );

    const destinationSuggestions = usePlaceSuggestions(
        destinationQuery,
        apiKey
    );

    const currentSuggestions =
        activeInput === "origin"
            ? originSuggestions.suggestions
            : activeInput === "destination"
                ? destinationSuggestions.suggestions
                : [];

    // ==========================================
    // 5. LẤY VỊ TRÍ HIỆN TẠI
    // ==========================================

    const handleUseCurrentLocation = useCallback(() => {
        if (!navigator.geolocation) {
            onNotification(
                "error",
                "Trình duyệt của bạn không hỗ trợ định vị."
            );

            return;
        }

        setLoadingCurrentLocation(true);
        setActiveInput(null);

        navigator.geolocation.getCurrentPosition(
            (position) => {
                const {
                    latitude,
                    longitude,
                } = position.coords;

                const currentPlace: LocationResult = {
                    formatted: "Vị trí hiện tại của tôi",
                    lat: latitude,
                    lon: longitude,
                };

                setOrigin(currentPlace);
                setOriginQuery(currentPlace.formatted);

                setLoadingCurrentLocation(false);

                if (map && map.isStyleLoaded()) {
                    map.flyTo({
                        center: [longitude, latitude],
                        zoom: 15,
                        speed: 1.2,
                        essential: true,
                    });
                }

                onNotification(
                    "success",
                    "Đã lấy vị trí hiện tại làm điểm xuất phát.",
                    3000
                );
            },
            (error) => {
                setLoadingCurrentLocation(false);

                let message =
                    "Không thể lấy vị trí hiện tại.";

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

                onNotification("error", message);
            },
            {
                enableHighAccuracy: true,
                timeout: 15000,
                maximumAge: 0,
            }
        );
    }, [map, onNotification]);

    // ==========================================
    // 6. TỰ ĐỘNG LẤY GPS KHI MỞ ROUTE PLANNER
    // ==========================================

    useEffect(() => {
        if (hasRequestedInitialLocation.current) {
            return;
        }

        hasRequestedInitialLocation.current = true;

        handleUseCurrentLocation();
    }, [handleUseCurrentLocation]);

    // ==========================================
    // 7. CHỌN ĐỊA ĐIỂM
    // ==========================================

    const handleSelectPlace = (
        place: LocationResult,
        type: "origin" | "destination"
    ) => {
        if (type === "origin") {
            setOrigin(place);
            setOriginQuery(place.formatted);
        } else {
            setDestination(place);
            setDestinationQuery(place.formatted);
        }

        setActiveInput(null);
    };

    // ==========================================
    // 8. XÓA HÀNH TRÌNH
    // ==========================================

    const handleClearRoute = () => {
        // Hủy hiệu lực những yêu cầu tìm trạm đang chạy.
        stationRequestIdRef.current += 1;

        // Xóa thông tin đồng bộ trước đó.
        lastNavigationStationSyncRef.current = null;

        if (navigationActive) {
            onStopNavigation();
        }

        if (map && map.isStyleLoaded()) {
            clearRouteLayer(map);

            if (map.getLayer(STATIONS_LAYER_ID)) {
                map.setFilter(STATIONS_LAYER_ID, null);
            }
        }

        setStations([]);
        setRouteInfo(null);
        setRouteGeometry(null);

        setOrigin(null);
        setDestination(null);

        setOriginQuery("");
        setDestinationQuery("");

        setActiveInput(null);

        setLoadingRoute(false);
        setLoadingStations(false);
    };

    // ==========================================
    // 9. TÌM TUYẾN ĐƯỜNG VÀ TRẠM SẠC
    // ==========================================

    const handleFindRoute = async () => {
        if (!map || !origin || !destination) {
            onNotification(
                "warning",
                "Vui lòng chọn điểm đi và điểm đến."
            );

            return;
        }

        if (!apiKey) {
            onNotification(
                "error",
                "Không tìm thấy Geoapify API Key."
            );

            return;
        }

        if (!map.isStyleLoaded()) {
            onNotification(
                "warning",
                "Bản đồ chưa tải xong. Vui lòng thử lại."
            );

            return;
        }

        if (navigationActive) {
            onStopNavigation();
        }

        // Hủy yêu cầu tìm trạm trước đó.
        stationRequestIdRef.current += 1;

        const currentRequestId =
            stationRequestIdRef.current;

        // Xóa thông tin đồng bộ tuyến dẫn đường cũ.
        lastNavigationStationSyncRef.current = null;

        setLoadingRoute(true);
        setLoadingStations(false);

        setStations([]);
        setRouteInfo(null);
        setRouteGeometry(null);

        try {
            // Xóa tuyến đường cũ.
            clearRouteLayer(map);

            if (map.getLayer(STATIONS_LAYER_ID)) {
                map.setFilter(STATIONS_LAYER_ID, null);
            }

            // Gọi Geoapify Routing API.
            const routeData = await fetchRoute(
                {
                    lat: origin.lat,
                    lon: origin.lon,
                },
                {
                    lat: destination.lat,
                    lon: destination.lon,
                },
                apiKey
            );

            if (
                currentRequestId !== stationRequestIdRef.current
            ) {
                return;
            }

            const routeFeature = routeData.features?.[0];

            if (!routeFeature?.geometry) {
                throw new Error(
                    "Không tìm thấy tuyến đường phù hợp."
                );
            }

            const geometry: RouteGeometry =
                routeFeature.geometry;

            setRouteGeometry(geometry);

            // Vẽ tuyến đường.
            addRouteLayer(map, geometry);

            // Lấy tọa độ tuyến đường.
            const coordinates: RoutePosition[] =
                geometry.type === "LineString"
                    ? geometry.coordinates
                    : geometry.coordinates.flat();

            const validCoordinates = coordinates.filter(
                (coordinate) =>
                    Number.isFinite(coordinate[0]) &&
                    Number.isFinite(coordinate[1])
            );

            // Căn bản đồ theo tuyến đường.
            if (validCoordinates.length > 0) {
                const lngs = validCoordinates.map(
                    (coordinate) => coordinate[0]
                );

                const lats = validCoordinates.map(
                    (coordinate) => coordinate[1]
                );

                const bounds: LngLatBoundsLike = [
                    [
                        Math.min(...lngs),
                        Math.min(...lats),
                    ],
                    [
                        Math.max(...lngs),
                        Math.max(...lats),
                    ],
                ];

                map.fitBounds(bounds, {
                    padding: 100,
                    maxZoom: 13,
                    duration: 1500,
                });
            }

            // Lưu thông tin tuyến đường.
            setRouteInfo({
                distance:
                    routeFeature.properties?.distance || 0,

                time:
                    routeFeature.properties?.time || 0,
            });

            setLoadingRoute(false);
            setLoadingStations(true);

            // Tìm trạm sạc trên tuyến đường.
            const stationData = await fetchStationsAlongRoute(
                geometry,
                radius
            );

            if (
                currentRequestId !== stationRequestIdRef.current
            ) {
                return;
            }

            const stationList: StationFeature[] =
                stationData.features || [];

            setStations(stationList);

            applyStationFilter(stationList);

            onNotification(
                "success",
                `Đã tìm thấy ${stationList.length.toLocaleString("vi-VN")} trạm sạc dọc tuyến đường.`,
                4000
            );
        } catch (error) {
            if (
                currentRequestId !== stationRequestIdRef.current
            ) {
                return;
            }

            if (map.isStyleLoaded()) {
                clearRouteLayer(map);

                if (map.getLayer(STATIONS_LAYER_ID)) {
                    map.setFilter(STATIONS_LAYER_ID, null);
                }
            }

            setStations([]);
            setRouteInfo(null);
            setRouteGeometry(null);

            onNotification(
                "error",
                error instanceof Error
                    ? error.message
                    : "Đã xảy ra lỗi khi tìm đường."
            );
        } finally {
            if (
                currentRequestId === stationRequestIdRef.current
            ) {
                setLoadingRoute(false);
                setLoadingStations(false);
            }
        }
    };

    // ==========================================
    // 10. ĐỒNG BỘ TRẠM SẠC KHI TUYẾN ĐƯỜNG THAY ĐỔI
    // ==========================================

    useEffect(() => {
        if (!navigationRouteGeometry) {
            return;
        }

        if (!map || !map.isStyleLoaded()) {
            return;
        }

        if (!apiKey) {
            return;
        }

        const lastSync =
            lastNavigationStationSyncRef.current;

        // Xác định geometry có thực sự thay đổi không.
        const geometryChanged =
            navigationRouteGeometry !== routeGeometry;

        // Xác định bán kính có thay đổi không.
        const radiusChanged =
            lastSync?.geometry === navigationRouteGeometry &&
            lastSync.radius !== radius;

        // Nếu geometry và bán kính đều không thay đổi,
        // không cần gọi API thêm lần nữa.
        if (!geometryChanged && !radiusChanged) {
            return;
        }

        // Ghi nhận geometry và bán kính cần đồng bộ.
        lastNavigationStationSyncRef.current = {
            geometry: navigationRouteGeometry,
            radius,
        };

        // Chỉ cập nhật geometry nội bộ nếu geometry mới.
        if (geometryChanged) {
            setRouteGeometry(navigationRouteGeometry);
        }

        // Hủy hiệu lực yêu cầu tìm trạm cũ.
        stationRequestIdRef.current += 1;

        const currentRequestId =
            stationRequestIdRef.current;

        let cancelled = false;

        const refreshStations = async () => {
            setLoadingStations(true);

            try {
                // Ẩn các trạm thuộc tuyến cũ.
                if (map.getLayer(STATIONS_LAYER_ID)) {
                    map.setFilter(STATIONS_LAYER_ID, [
                        "in",
                        ["get", "id"],
                        ["literal", []],
                    ]);
                }

                // Tìm trạm theo geometry mới
                // và bán kính hiện tại.
                const stationData =
                    await fetchStationsAlongRoute(
                        navigationRouteGeometry,
                        radius
                    );

                if (
                    cancelled ||
                    currentRequestId !== stationRequestIdRef.current
                ) {
                    return;
                }

                const stationList: StationFeature[] =
                    stationData.features || [];

                // Cập nhật danh sách trạm.
                setStations(stationList);

                // Cập nhật marker trên bản đồ.
                applyStationFilter(stationList);

                onNotification(
                    "success",
                    `Đã cập nhật danh sách trạm sạc: ${stationList.length.toLocaleString("vi-VN")} trạm.`,
                    4000
                );
            } catch (error) {
                if (
                    cancelled ||
                    currentRequestId !== stationRequestIdRef.current
                ) {
                    return;
                }

                console.error(
                    "Refresh stations error:",
                    error
                );

                setStations([]);

                applyStationFilter([]);

                onNotification(
                    "error",
                    "Đã cập nhật tuyến đường nhưng không thể tải lại danh sách trạm sạc."
                );
            } finally {
                if (
                    !cancelled &&
                    currentRequestId === stationRequestIdRef.current
                ) {
                    setLoadingStations(false);
                }
            }
        };

        void refreshStations();

        return () => {
            cancelled = true;
        };
    }, [
        navigationRouteGeometry,
        routeGeometry,
        radius,
        map,
        apiKey,
        applyStationFilter,
        onNotification,
    ]);

    // ==========================================
    // 11. CHỌN TRẠM SẠC
    // ==========================================

    const handleSelectStation = (
        station: StationFeature
    ) => {
        if (!map) {
            return;
        }

        onStationSelect(station);

        map.flyTo({
            center: station.geometry.coordinates,
            zoom: 16,
            speed: 1.2,
            essential: true,
        });
    };

    // ==========================================
    // 12. ĐỊNH DẠNG THÔNG TIN
    // ==========================================

    const formatDistance = (distance: number) => {
        if (distance < 1000) {
            return `${Math.round(distance)} m`;
        }

        return `${(distance / 1000).toFixed(2)} km`;
    };

    const formatTime = (seconds: number) => {
        const minutes = Math.round(seconds / 60);

        if (minutes < 60) {
            return `${minutes} phút`;
        }

        const hours = Math.floor(minutes / 60);
        const remainingMinutes = minutes % 60;

        return `${hours} giờ ${remainingMinutes} phút`;
    };

    // ==========================================
    // 13. TRẢ DỮ LIỆU CHO COMPONENT
    // ==========================================

    return {
        // State
        originQuery,
        setOriginQuery,

        destinationQuery,
        setDestinationQuery,

        origin,
        destination,

        activeInput,
        setActiveInput,

        radius,
        setRadius,

        stations,
        routeInfo,
        routeGeometry,

        loadingRoute,
        loadingStations,
        loadingCurrentLocation,

        // Autocomplete
        originSuggestions,
        destinationSuggestions,
        currentSuggestions,

        // Handlers
        handleUseCurrentLocation,
        handleSelectPlace,
        handleClearRoute,
        handleFindRoute,
        handleSelectStation,

        // Formatters
        formatDistance,
        formatTime,
    };
}
