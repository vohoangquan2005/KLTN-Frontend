
"use client";

import {
    useCallback,
    useEffect,
    useRef,
    useState,
} from "react";

import {
    Map as MapLibreMap,
    NavigationControl,
    setWorkerUrl,
    type GeoJSONSource,
} from "maplibre-gl";

import "maplibre-gl/dist/maplibre-gl.css";

import type {
    StationFeature,
    StationFeatureCollection,
} from "@/src/types/station";

import {
    addStationLayers,
    updateSelectedStation,
    setStationLayersVisibility,
} from "@/src/component/Map/layers/StationLayer";

import {
    useRerouting,
} from "@/src/component/Map/hooks/useRerouting";

import {
    useNavigation,
} from "@/src/component/Map/hooks/useNavigation";

setWorkerUrl(
    new URL(
        "maplibre-gl/dist/maplibre-gl-worker.mjs",
        import.meta.url
    ).toString()
);

const BACKEND_API_URL =
    process.env.NEXT_PUBLIC_BACKEND_API_URL ||
    "http://localhost:3001";

const API_URL = `${BACKEND_API_URL}/stations`;

const USER_LOCATION_SOURCE_ID = "user-location-source";
const USER_LOCATION_OUTER_LAYER_ID = "user-location-outer";
const USER_LOCATION_INNER_LAYER_ID = "user-location-inner";

interface UseMapProps {
    onStationSelect: (station: StationFeature) => void;
    onClearSelection: () => void;
    onNotification: (
        type: "success" | "error" | "warning" | "info",
        message: string,
        duration?: number
    ) => void;
}

export function useMap({
    onStationSelect,
    onClearSelection,
    onNotification,
}: UseMapProps) {
    // =========================================
    // 1. QUẢN LÝ MAP
    // =========================================

    const mapContainer = useRef<HTMLDivElement | null>(null);

    const mapRef = useRef<MapLibreMap | null>(null);

    const [mapInstance, setMapInstance] =
        useState<MapLibreMap | null>(null);

    const apiKey =
        process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY || "";

    // =========================================
    // 2. LƯU CALLBACK MỚI NHẤT
    // =========================================

    const callbacksRef = useRef({
        onStationSelect,
        onClearSelection,
        onNotification,
    });

    callbacksRef.current = {
        onStationSelect,
        onClearSelection,
        onNotification,
    };

    // =========================================
    // 3. QUẢN LÝ TỰ ĐỘNG TÌM LẠI TUYẾN ĐƯỜNG
    // =========================================

    const {
        beginRerouting,
        checkPosition,
        resetRerouting,
    } = useRerouting({
        map: mapInstance,
        apiKey,
        onNotification,
    });

    // =========================================
    // 4. CẬP NHẬT VỊ TRÍ NGƯỜI DÙNG
    // =========================================

    const updateUserLocation = useCallback(
        (
            longitude: number,
            latitude: number,
            heading: number | null
        ) => {
            const map = mapRef.current;

            if (!map || !map.isStyleLoaded()) return;

            const source = map.getSource(
                USER_LOCATION_SOURCE_ID
            ) as GeoJSONSource | undefined;

            if (!source) return;

            source.setData({
                type: "FeatureCollection",
                features: [
                    {
                        type: "Feature",
                        geometry: {
                            type: "Point",
                            coordinates: [
                                longitude,
                                latitude,
                            ],
                        },
                        properties: {},
                    },
                ],
            });

            // Camera bám theo vị trí người dùng
            map.easeTo({
                center: [
                    longitude,
                    latitude,
                ],
                zoom: 17,
                pitch: 50,
                bearing:
                    heading !== null &&
                    Number.isFinite(heading)
                        ? heading
                        : map.getBearing(),
                duration: 700,
                essential: true,
            });
        },
        []
    );

    // =========================================
    // 5. QUẢN LÝ GPS VÀ DẪN ĐƯỜNG
    // =========================================

    const {
        startNavigation,
        stopNavigation,
        stopTracking,
    } = useNavigation({
        map: mapInstance,
        apiKey,
        updateUserLocation,
        beginRerouting,
        checkPosition,
        resetRerouting,
        onNotification,
    });

    // Lưu stopTracking mới nhất để cleanup sử dụng
    const stopTrackingRef = useRef(stopTracking);

    stopTrackingRef.current = stopTracking;

    // =========================================
    // 6. KHỞI TẠO BẢN ĐỒ
    // =========================================

    useEffect(() => {
        if (!mapContainer.current) return;

        if (!apiKey) {
            callbacksRef.current.onNotification(
                "error",
                "Không tìm thấy Geoapify API Key.",
                0
            );

            return;
        }

        let mapRemoved = false;

        const map = new MapLibreMap({
            container: mapContainer.current,
            style: `https://maps.geoapify.com/v1/styles/osm-bright/style.json?apiKey=${apiKey}`,
            center: [106.5, 16],
            zoom: 5,
        });

        mapRef.current = map;

        map.addControl(
            new NavigationControl(),
            "top-right"
        );

        // -----------------------------------------
        // Khi bản đồ tải xong
        // -----------------------------------------

        map.on("load", async () => {
            if (mapRemoved) return;

            setMapInstance(map);

            // Source vị trí người dùng
            map.addSource(USER_LOCATION_SOURCE_ID, {
                type: "geojson",
                data: {
                    type: "FeatureCollection",
                    features: [],
                },
            });

            // Vòng tròn bên ngoài
            map.addLayer({
                id: USER_LOCATION_OUTER_LAYER_ID,
                type: "circle",
                source: USER_LOCATION_SOURCE_ID,
                paint: {
                    "circle-radius": 13,
                    "circle-color": "#3B82F6",
                    "circle-opacity": 0.25,
                },
            });

            // Chấm xanh vị trí hiện tại
            map.addLayer({
                id: USER_LOCATION_INNER_LAYER_ID,
                type: "circle",
                source: USER_LOCATION_SOURCE_ID,
                paint: {
                    "circle-radius": 7,
                    "circle-color": "#2563EB",
                    "circle-stroke-width": 3,
                    "circle-stroke-color": "#FFFFFF",
                },
            });

            callbacksRef.current.onNotification(
                "info",
                "Đang tải dữ liệu trạm sạc...",
                0
            );

            try {
                const response = await fetch(API_URL);

                if (!response.ok) {
                    throw new Error(
                        "Không thể tải dữ liệu trạm sạc."
                    );
                }

                const stationData: StationFeatureCollection =
                    await response.json();

                if (mapRemoved) return;

                addStationLayers(
                    map,
                    stationData,
                    (station) => {
                        callbacksRef.current.onStationSelect(
                            station
                        );
                    },
                    () => {
                        callbacksRef.current.onClearSelection();
                    },
                    (
                        type,
                        message,
                        duration
                    ) => {
                        callbacksRef.current.onNotification(
                            type,
                            message,
                            duration
                        );
                    },
                    () => mapRemoved
                );
            } catch {
                if (mapRemoved) return;

                callbacksRef.current.onNotification(
                    "error",
                    "Không thể tải dữ liệu trạm sạc. Vui lòng kiểm tra Backend.",
                    0
                );
            }
        });

        // -----------------------------------------
        // Xử lý lỗi bản đồ
        // -----------------------------------------

        map.on("error", (event) => {
            if (mapRemoved) return;

            callbacksRef.current.onNotification(
                "error",
                `Lỗi tải bản đồ: ${
                    event.error?.message || "Không xác định"
                }`,
                0
            );
        });

        // -----------------------------------------
        // Dọn dẹp bản đồ
        // -----------------------------------------

        return () => {
            mapRemoved = true;

            // Dừng GPS và hủy phiên rerouting
            stopTrackingRef.current();

            // Hủy bản đồ
            map.remove();

            mapRef.current = null;

            setMapInstance(null);
        };
    }, [apiKey]);

    // =========================================
    // 7. CHỌN TRẠM SẠC TRÊN BẢN ĐỒ
    // =========================================

    const selectStationOnMap = useCallback(
        (station: StationFeature | null) => {
            const map = mapRef.current;

            if (!map || !map.isStyleLoaded()) return;

            updateSelectedStation(
                map,
                station
            );
        },
        []
    );

    // =========================================
    // 8. ẨN / HIỆN TRẠM SẠC
    // =========================================

    const setStationVisibility = useCallback(
        (visible: boolean) => {
            const map = mapRef.current;

            if (!map || !map.isStyleLoaded()) return;

            setStationLayersVisibility(
                map,
                visible
            );
        },
        []
    );

    // =========================================
    // 9. TRẢ VỀ CÁC CHỨC NĂNG CHO MAPVIEW
    // =========================================

    return {
        mapContainer,
        mapRef,
        mapInstance,
        selectStationOnMap,
        setStationVisibility,
        startNavigation,
        stopNavigation,
    };
}
