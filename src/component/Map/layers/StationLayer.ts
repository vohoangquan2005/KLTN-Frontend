
import {
    type Map as MapLibreMap,
    type GeoJSONSource,
} from "maplibre-gl";

import type {
    StationFeature,
    StationFeatureCollection,
} from "@/src/types/station";

import type {
    LocationResult,
} from "@/src/types/location";

// ==========================================
// 1. ID CỦA SOURCE VÀ LAYER
// ==========================================

const STATIONS_SOURCE_ID = "stations-source";
const SELECTED_STATION_SOURCE_ID = "selected-station-source";

const STATIONS_LAYER_ID = "stations-layer";
const SELECTED_STATION_LAYER_ID = "selected-station-layer";

const NORMAL_ICON_ID = "charging-station-icon";
const SELECTED_ICON_ID = "charging-station-selected-icon";

// ==========================================
// 2. LƯU TRẠNG THÁI THEO TỪNG BẢN ĐỒ
// ==========================================

// Lưu dữ liệu trạm sạc ban đầu
const originalStationData =
    new WeakMap<MapLibreMap, StationFeatureCollection>();

// Lưu trạng thái hiển thị layer
const stationLayerVisibility =
    new WeakMap<MapLibreMap, boolean>();

// Lưu địa điểm đang được sử dụng để lọc
const activeLocationFilter =
    new WeakMap<MapLibreMap, LocationResult>();

// GeoJSON rỗng
export const EMPTY_FEATURE_COLLECTION: StationFeatureCollection = {
    type: "FeatureCollection",
    features: [],
};

// ==========================================
// 3. CHUẨN HÓA CHUỖI ĐỊA CHỈ
// ==========================================

function normalizeAddress(value: string): string {
    return value
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/Đ/g, "D")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim()
        .replace(/\s+/g, " ");
}

// Kiểm tra địa chỉ có chứa tên đơn vị hành chính hay không
function addressContains(
    address: string,
    administrativeName: string
): boolean {
    const normalizedAddress = normalizeAddress(address);
    const normalizedName = normalizeAddress(administrativeName);

    if (!normalizedAddress || !normalizedName) {
        return false;
    }

    // Tránh khớp các tên quá ngắn
    if (normalizedName.length < 3) {
        return false;
    }

    return (
        ` ${normalizedAddress} `
    ).includes(
        ` ${normalizedName} `
    );
}

// ==========================================
// 4. XÁC ĐỊNH CẤP ĐỊA GIỚI CẦN LỌC
// ==========================================

function getAdministrativeAreas(
    location: LocationResult
): string[] {
    /*
     * Ưu tiên:
     * 1. Thành phố / thị xã / thị trấn
     * 2. Quận / huyện
     * 3. Tỉnh / thành phố cấp tỉnh
     *
     * Không ưu tiên phường/xã vì dữ liệu địa chỉ
     * trạm sạc có thể không ghi đầy đủ cấp này.
     */

    const areas = [
        location.city,
        location.town,
        location.village,
        location.municipality,
        location.county,
        location.district,
        location.state,
    ];

    const uniqueAreas: string[] = [];

    for (const area of areas) {
        if (!area?.trim()) continue;

        const exists = uniqueAreas.some(
            (item) =>
                normalizeAddress(item) ===
                normalizeAddress(area)
        );

        if (!exists) {
            uniqueAreas.push(area.trim());
        }
    }

    return uniqueAreas;
}

// ==========================================
// 5. LỌC DỮ LIỆU TRẠM SẠC
// ==========================================

function filterStationData(
    stationData: StationFeatureCollection,
    location: LocationResult
): StationFeatureCollection {
    const administrativeAreas =
        getAdministrativeAreas(location);

    if (administrativeAreas.length === 0) {
        return EMPTY_FEATURE_COLLECTION;
    }

    /*
     * Thử từ đơn vị hành chính nhỏ nhất
     * đến đơn vị lớn nhất.
     *
     * Nếu cấp thành phố không tìm được trạm,
     * thử cấp quận/huyện, sau đó đến tỉnh.
     */

    for (const area of administrativeAreas) {
        const filteredFeatures =
            stationData.features.filter((station) =>
                addressContains(
                    station.properties.dia_chi || "",
                    area
                )
            );

        if (filteredFeatures.length > 0) {
            return {
                type: "FeatureCollection",
                features: filteredFeatures,
            };
        }
    }

    return EMPTY_FEATURE_COLLECTION;
}

// ==========================================
// 6. CẬP NHẬT SOURCE TRẠM SẠC
// ==========================================

function updateStationSource(
    map: MapLibreMap,
    data: StationFeatureCollection
) {
    const source = map.getSource(
        STATIONS_SOURCE_ID
    ) as GeoJSONSource | undefined;

    if (!source) return;

    source.setData(data);
}

// Áp dụng bộ lọc hiện tại
function applyCurrentLocationFilter(
    map: MapLibreMap
) {
    const location = activeLocationFilter.get(map);

    const originalData = originalStationData.get(map);

    if (!location || !originalData) return;

    const filteredData = filterStationData(
        originalData,
        location
    );

    updateStationSource(map, filteredData);

    // Xóa icon trạm đang chọn để tránh giữ lại
    // một trạm nằm ngoài khu vực lọc
    updateSelectedStation(map, null);
}

// ==========================================
// 7. LỌC TRẠM SẠC THEO ĐỊA ĐIỂM
// ==========================================

export function filterStationsByLocation(
    map: MapLibreMap,
    location: LocationResult
) {
    activeLocationFilter.set(map, location);

    applyCurrentLocationFilter(map);
}

// ==========================================
// 8. KHÔI PHỤC TOÀN BỘ TRẠM SẠC
// ==========================================

export function restoreAllStations(
    map: MapLibreMap
) {
    activeLocationFilter.delete(map);

    const originalData = originalStationData.get(map);

    if (!originalData) return;

    updateStationSource(map, originalData);

    updateSelectedStation(map, null);
}

// ==========================================
// 9. ẨN / HIỆN LAYER TRẠM SẠC
// ==========================================

export function setStationLayersVisibility(
    map: MapLibreMap,
    visible: boolean
) {
    stationLayerVisibility.set(map, visible);

    const visibility = visible ? "visible" : "none";

    if (map.getLayer(STATIONS_LAYER_ID)) {
        map.setLayoutProperty(
            STATIONS_LAYER_ID,
            "visibility",
            visibility
        );
    }

    if (map.getLayer(SELECTED_STATION_LAYER_ID)) {
        map.setLayoutProperty(
            SELECTED_STATION_LAYER_ID,
            "visibility",
            visibility
        );
    }
}

function applyStationLayerVisibility(
    map: MapLibreMap
) {
    const visible =
        stationLayerVisibility.get(map) ?? true;

    setStationLayersVisibility(map, visible);
}

// ==========================================
// 10. CẬP NHẬT TRẠM ĐƯỢC CHỌN
// ==========================================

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

// ==========================================
// 11. TẠO SOURCE VÀ LAYER TRẠM SẠC
// ==========================================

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
    // Lưu dữ liệu gốc để khôi phục sau khi lọc
    originalStationData.set(map, stationData);

    // Source chứa dữ liệu trạm sạc
    map.addSource(STATIONS_SOURCE_ID, {
        type: "geojson",
        data: stationData,
    });

    // Source chứa trạm đang được chọn
    map.addSource(SELECTED_STATION_SOURCE_ID, {
        type: "geojson",
        data: EMPTY_FEATURE_COLLECTION,
    });

    // ------------------------------------------
    // TẢI ICON MẶC ĐỊNH
    // ------------------------------------------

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

        applyStationLayerVisibility(map);

        // Áp dụng bộ lọc nếu người dùng đã chọn
        // địa điểm trước khi dữ liệu trạm tải xong
        applyCurrentLocationFilter(map);

        // Click vào trạm sạc
        map.on("click", STATIONS_LAYER_ID, (event) => {
            const feature = event.features?.[0];

            if (!feature) return;

            const station =
                feature as unknown as StationFeature;

            updateSelectedStation(map, station);

            onStationSelect(station);
        });

        // Con trỏ khi di chuột vào trạm
        map.on("mouseenter", STATIONS_LAYER_ID, () => {
            map.getCanvas().style.cursor = "pointer";
        });

        map.on("mouseleave", STATIONS_LAYER_ID, () => {
            map.getCanvas().style.cursor = "";
        });

        // Click vùng trống
        map.on("click", (event) => {
            const features = map.queryRenderedFeatures(
                event.point,
                {
                    layers: [STATIONS_LAYER_ID],
                }
            );

            if (features.length > 0) return;

            updateSelectedStation(map, null);

            onClearSelection();
        });

        const currentData =
            activeLocationFilter.has(map)
                ? filterStationData(
                    stationData,
                    activeLocationFilter.get(map)!
                )
                : stationData;

        onNotification(
            "success",
            `Đã tải ${currentData.features.length.toLocaleString("vi-VN")} / ${stationData.features.length.toLocaleString("vi-VN")} trạm sạc.`,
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

    // ------------------------------------------
    // TẢI ICON TRẠM ĐƯỢC CHỌN
    // ------------------------------------------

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

        applyStationLayerVisibility(map);
    };

    selectedIcon.onerror = () => {
        if (isMapRemoved()) return;

        onNotification(
            "warning",
            "Không thể tải icon trạm sạc được chọn.",
            0
        );
    };

    selectedIcon.src =
        "/icons/charging-station-selected.png";
}
