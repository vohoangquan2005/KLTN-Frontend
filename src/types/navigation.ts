
import type { Map as MapLibreMap } from "maplibre-gl";

import type { StationFeature } from "./station";
import type { RouteGeometry } from "./route";

import type {
    NavigationProgress,
} from "@/src/component/Map/utils/NavigationUtils";

// Tọa độ điểm đến dùng khi bắt đầu dẫn đường
export interface NavigationDestination {
    lat: number;
    lon: number;
}

export interface NavigationCallbacks {
    destination: NavigationDestination;
    onStarted: () => void;
    onError: () => void;
    onProgress?: (progress: NavigationProgress) => void;
    onLocationUpdate?: (position: { lat: number; lon: number }) => void;
    onRouteGeometryChange: (
        geometry: RouteGeometry
    ) => void;
}

export interface UseMapReturn {
    mapContainer: React.RefObject<HTMLDivElement | null>;
    mapRef: React.RefObject<MapLibreMap | null>;
    mapInstance: MapLibreMap | null;

    selectStationOnMap: (
        station: StationFeature | null
    ) => void;

    startNavigation: (
        callbacks: NavigationCallbacks
    ) => void;

    stopNavigation: () => void;
}

export interface RoutePlannerProps {
    map: MapLibreMap | null;

    onStationSelect: (station: StationFeature) => void;

    onNotification: (
        type: "success" | "error" | "warning" | "info",
        message: string,
        duration?: number
    ) => void;

    navigationActive: boolean;
    onStartNavigation: () => void;
    onStopNavigation: () => void;

    // Geometry tuyến đường do RoutePlanner hoặc dẫn đường tạo ra
    onRouteGeometryChange: (
        geometry: RouteGeometry | null
    ) => void;

    // Geometry mới được cập nhật từ MapView
    navigationRouteGeometry: RouteGeometry | null;

    // Tọa độ điểm đến
    onDestinationChange: (
        destination: NavigationDestination | null
    ) => void;

    navigationProgress: NavigationProgress | null;

    // Tọa độ GPS trực tiếp trong lúc dẫn đường
    navigationPosition?: { lat: number; lon: number } | null;

    // Thông báo trạng thái tuyến đường cho sidebar
    onRouteActiveChange?: (active: boolean) => void;
}
