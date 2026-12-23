// Tạo nguồn dữ liệu trạm sạc, icon và layer trên bản đồ
import {
    type Map as MapLibreMap,
    type GeoJSONSource,
} from "maplibre-gl";

import type {
    StationFeature,
    StationFeatureCollection,
} from "@/src/types/station";

// ID của các source
const STATIONS_SOURCE_ID = "stations-source";
const SELECTED_STATION_SOURCE_ID = "selected-station-source";

// ID của các layer
const STATIONS_LAYER_ID = "stations-layer";
const SELECTED_STATION_LAYER_ID = "selected-station-layer";

// ID của các icon
const NORMAL_ICON_ID = "charging-station-icon";
const SELECTED_ICON_ID = "charging-station-selected-icon";

// GeoJSON rỗng
export const EMPTY_FEATURE_COLLECTION = {
    type: "FeatureCollection" as const,
    features: [],
};

// Cập nhật vị trí icon trạm được chọn
export function updateSelectedStation(
    map: MapLibreMap,
    station: StationFeature | null
) {
    const source = map.getSource(
        SELECTED_STATION_SOURCE_ID
    ) as GeoJSONSource | undefined;

    if (!source) return;

    if (!station) {
        source.setData(EMPTY_FEATURE_COLLECTION);
        return;
    }

    source.setData({
        type: "FeatureCollection",
        features: [
            {
                type: "Feature",
                geometry: station.geometry,
                properties: {},
            },
        ],
    });
}

// Tạo source và layer trạm sạc
export function addStationLayers(
    map: MapLibreMap,
    stationData: StationFeatureCollection,
    onStationSelect: (station: StationFeature) => void,
    onClearSelection: () => void,
    onNotification: (
        type: "success" | "error" | "warning",
        message: string,
        duration?: number
    ) => void,
    isMapRemoved: () => boolean
) {
    // Source chứa toàn bộ trạm sạc
    map.addSource(STATIONS_SOURCE_ID, {
        type: "geojson",
        data: stationData,
    });

    // Source chứa trạm đang được chọn
    map.addSource(SELECTED_STATION_SOURCE_ID, {
        type: "geojson",
        data: EMPTY_FEATURE_COLLECTION,
    });

    // Tải icon mặc định
    const normalIcon = new Image();

    normalIcon.onload = () => {
        if (isMapRemoved()) return;

        if (!map.hasImage(NORMAL_ICON_ID)) {
            map.addImage(NORMAL_ICON_ID, normalIcon);
        }

        if (!map.getLayer(STATIONS_LAYER_ID)) {
            map.addLayer({
                id: STATIONS_LAYER_ID,
                type: "symbol",
                source: STATIONS_SOURCE_ID,
                layout: {
                    "icon-image": NORMAL_ICON_ID,
                    "icon-size": 0.35,
                    "icon-anchor": "bottom",
                    "icon-allow-overlap": true,
                    "icon-ignore-placement": true,
                },
            });
        }

        // Click vào trạm sạc
        map.on("click", STATIONS_LAYER_ID, (event) => {
            const feature = event.features?.[0];

            if (!feature) return;

            const station = feature as unknown as StationFeature;

            // Cập nhật icon trạm được chọn
            updateSelectedStation(map, station);

            // Cập nhật thông tin trạm
            onStationSelect(station);
        });

        // Đổi con trỏ khi di chuột vào trạm
        map.on("mouseenter", STATIONS_LAYER_ID, () => {
            map.getCanvas().style.cursor = "pointer";
        });

        map.on("mouseleave", STATIONS_LAYER_ID, () => {
            map.getCanvas().style.cursor = "";
        });

        // Click vào vùng trống
        map.on("click", (event) => {
            const features = map.queryRenderedFeatures(
                event.point,
                {
                    layers: [STATIONS_LAYER_ID],
                }
            );

            if (features.length > 0) return;

            // Xóa icon trạm được chọn
            updateSelectedStation(map, null);

            // Đóng bảng thông tin
            onClearSelection();
        });

        onNotification(
            "success",
            `Đã tải ${stationData.features.length.toLocaleString("vi-VN")} trạm sạc.`,
            4000
        );
    };

    normalIcon.onerror = () => {
        if (isMapRemoved()) return;

        onNotification(
            "error",
            "Không thể tải icon trạm sạc mặc định.",
            0
        );
    };

    normalIcon.src = "/icons/charging-station.png";

    // Tải icon trạm được chọn
    const selectedIcon = new Image();

    selectedIcon.onload = () => {
        if (isMapRemoved()) return;

        if (!map.hasImage(SELECTED_ICON_ID)) {
            map.addImage(SELECTED_ICON_ID, selectedIcon);
        }

        if (!map.getLayer(SELECTED_STATION_LAYER_ID)) {
            map.addLayer({
                id: SELECTED_STATION_LAYER_ID,
                type: "symbol",
                source: SELECTED_STATION_SOURCE_ID,
                layout: {
                    "icon-image": SELECTED_ICON_ID,
                    "icon-size": 0.35,
                    "icon-anchor": "bottom",
                    "icon-allow-overlap": true,
                    "icon-ignore-placement": true,
                },
            });
        }
    };

    selectedIcon.onerror = () => {
        if (isMapRemoved()) return;

        onNotification(
            "warning",
            "Không thể tải icon trạm sạc được chọn.",
            0
        );
    };

    selectedIcon.src = "/icons/charging-station-selected.png";
}
