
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

import {
    reapplyStationLayerFilters,
    setStationLayerFilter,
} from "./StationFilter";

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

const ADMIN_PREFIX_REGEX =
    /^(?:thanh pho|tp|tinh|quan|huyen|thi xa|tx|thi tran|tt|phuong|xa)\s+/;

const AREA_ALIASES: Record<string, string[]> = {
    "ho chi minh": [
        "ho chi minh",
        "tp hcm",
        "tphcm",
        "hcm",
        "sai gon",
    ],
    "thu duc": [
        "thu duc",
        "tp thu duc",
        "thanh pho thu duc",
        "quan thu duc",
    ],
    "thua thien hue": [
        "thua thien hue",
        "hue",
    ],
    "ba ria vung tau": [
        "ba ria vung tau",
        "ba ria",
        "vung tau",
        "brvt",
    ],
};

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

function stripAdminPrefix(normalizedValue: string): string {
    return normalizedValue.replace(ADMIN_PREFIX_REGEX, "").trim();
}

function getSearchCandidates(administrativeName: string): string[] {
    const normalized = normalizeAddress(administrativeName);
    if (!normalized) return [];

    const core = stripAdminPrefix(normalized);

    // Xử lý quận/phường đánh số như "Quận 1", "Phường 12"
    // để tránh khớp nhầm với số nhà.
    if (/^\d+$/.test(core)) {
        if (/^(?:quan|q)\s+\d+$/.test(normalized)) {
            return [`quan ${core}`, `q ${core}`, `q${core}`];
        }
        if (/^(?:phuong|p)\s+\d+$/.test(normalized)) {
            return [`phuong ${core}`, `p ${core}`, `p${core}`];
        }
        return [normalized];
    }

    const candidates = new Set<string>();

    if (normalized.length >= 3) {
        candidates.add(normalized);
    }

    if (core.length >= 3) {
        candidates.add(core);
    }

    const aliases = AREA_ALIASES[core] || AREA_ALIASES[normalized];
    if (aliases) {
        for (const alias of aliases) {
            candidates.add(alias);
        }
    }

    return [...candidates];
}

// Kiểm tra địa chỉ có chứa tên đơn vị hành chính hay không
function addressContains(
    address: string,
    administrativeName: string
): boolean {
    const normalizedAddress = normalizeAddress(address);

    if (!normalizedAddress) {
        return false;
    }

    const paddedAddress = ` ${normalizedAddress} `;
    const candidates = getSearchCandidates(administrativeName);

    return candidates.some((candidate) =>
        paddedAddress.includes(` ${candidate} `)
    );
}

// ==========================================
// 4. XÁC ĐỊNH CẤP ĐỊA GIỚI CẦN LỌC
// ==========================================

function getAdministrativeAreas(
    location: LocationResult
): string[] {
    /*
     * Ưu tiên từ đơn vị hành chính nhỏ nhất
     * đến lớn nhất để vừa hỗ trợ lọc theo quận/phường
     * vừa tự động nới rộng khi địa chỉ trạm sạc
     * không ghi đầy đủ cấp nhỏ.
     */

    const areas = [
        location.neighbourhood,
        location.quarter,
        location.suburb,
        location.city_district,
        location.district,
        location.county,
        location.village,
        location.town,
        location.municipality,
        location.city,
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

// Kiểm tra trạm có nằm trong khung giới hạn bbox không
function filterStationsByBbox(
    stationData: StationFeatureCollection,
    location: LocationResult
): StationFeature[] {
    const bbox = location.bbox;
    if (!bbox) return [];

    const minLon = Math.min(bbox.lon1, bbox.lon2);
    const maxLon = Math.max(bbox.lon1, bbox.lon2);
    const minLat = Math.min(bbox.lat1, bbox.lat2);
    const maxLat = Math.max(bbox.lat1, bbox.lat2);

    return stationData.features.filter((station) => {
        const [lon, lat] = station.geometry.coordinates;
        return (
            lon >= minLon &&
            lon <= maxLon &&
            lat >= minLat &&
            lat <= maxLat
        );
    });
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

    /*
     * Thử từ đơn vị hành chính nhỏ nhất
     * đến đơn vị lớn nhất.
     *
     * Nếu không khớp được theo địa chỉ,
     * dự phòng bằng bbox do Geoapify trả về.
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

    const bboxFeatures = filterStationsByBbox(
        stationData,
        location
    );

    if (bboxFeatures.length > 0) {
        return {
            type: "FeatureCollection",
            features: bboxFeatures,
        };
    }

    return EMPTY_FEATURE_COLLECTION;
}

// ==========================================
// 6. ÁP DỤNG BỘ LỌC KHU VỰC QUA STATIONFILTER
// ==========================================

function applyCurrentLocationFilter(
    map: MapLibreMap
): StationFeature[] | null {
    const location = activeLocationFilter.get(map);

    const originalData = originalStationData.get(map);

    if (!location || !originalData) return null;

    const filteredData = filterStationData(
        originalData,
        location
    );

    const stationIds = filteredData.features.map(
        (station) => station.properties.id
    );

    setStationLayerFilter(map, "area", stationIds);

    // Xóa icon trạm đang chọn để tránh giữ lại
    // một trạm nằm ngoài khu vực lọc
    updateSelectedStation(map, null);

    return filteredData.features;
}

// ==========================================
// 7. LỌC TRẠM SẠC THEO ĐỊA ĐIỂM
// ==========================================

export function filterStationsByLocation(
    map: MapLibreMap,
    location: LocationResult
): StationFeature[] {
    activeLocationFilter.set(map, location);

    return applyCurrentLocationFilter(map) ?? [];
}

// ==========================================
// 8. KHÔI PHỤC TOÀN BỘ TRẠM SẠC (XÓA LỌC KHU VỰC)
// ==========================================

export function restoreAllStations(
    map: MapLibreMap
) {
    activeLocationFilter.delete(map);

    setStationLayerFilter(map, "area", null);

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

        // Áp dụng lại các bộ lọc khác nếu đã thiết lập trước đó
        reapplyStationLayerFilters(map);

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
