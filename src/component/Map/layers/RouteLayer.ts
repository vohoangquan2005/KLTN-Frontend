// Hiển thị tuyến đường
import {
    type Map as MapLibreMap,
    type GeoJSONSource,
} from "maplibre-gl";

import type {
    RouteGeometry,
} from "@/src/types/route";

const ROUTE_SOURCE_ID = "route-source";
const ROUTE_LAYER_ID = "route-layer";

// Tạo GeoJSON Source và vẽ tuyến đường
export function addRouteLayer(
    map: MapLibreMap,
    geometry: RouteGeometry
) {
    const routeFeature = {
        type: "Feature" as const,
        properties: {},
        geometry,
    };

    const existingSource = map.getSource(
        ROUTE_SOURCE_ID
    ) as GeoJSONSource | undefined;

    if (existingSource) {
        existingSource.setData(routeFeature);
    } else {
        map.addSource(ROUTE_SOURCE_ID, {
            type: "geojson",
            data: routeFeature,
        });
    }

    // Tạo Line Layer nếu chưa tồn tại
    if (!map.getLayer(ROUTE_LAYER_ID)) {
        map.addLayer(
            {
                id: ROUTE_LAYER_ID,
                type: "line",
                source: ROUTE_SOURCE_ID,

                layout: {
                    "line-cap": "round",
                    "line-join": "round",
                },

                paint: {
                    "line-color": "#2563eb",
                    "line-width": 5,
                    "line-opacity": 0.9,
                },
            },
            map.getLayer("stations-layer")
                ? "stations-layer"
                : undefined
        );
    }
}

// Xóa tuyến đường
export function clearRouteLayer(
    map: MapLibreMap
) {
    if (map.getLayer(ROUTE_LAYER_ID)) {
        map.removeLayer(ROUTE_LAYER_ID);
    }

    if (map.getSource(ROUTE_SOURCE_ID)) {
        map.removeSource(ROUTE_SOURCE_ID);
    }
}
