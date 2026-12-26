// Hiển thị các marker đánh dấu trạm sạc được đề xuất dọc tuyến đường
import {
    Marker,
    type Map as MapLibreMap,
} from "maplibre-gl";

import type { StationFeature } from "@/src/types/station";
import type { RecommendedStop } from "@/src/component/Map/utils/StationRecommendationUtils";

const markersByMap = new WeakMap<MapLibreMap, Marker[]>();

export function clearRecommendedStationMarkers(map: MapLibreMap | null) {
    if (!map) return;

    const existing = markersByMap.get(map);
    if (!existing) return;

    for (const marker of existing) {
        marker.remove();
    }

    markersByMap.delete(map);
}

export function setRecommendedStationMarkers(
    map: MapLibreMap | null,
    stops: RecommendedStop[],
    activeStopIndex: number,
    onStationSelect?: (station: StationFeature) => void
) {
    if (!map) return;

    clearRecommendedStationMarkers(map);

    if (stops.length === 0) return;

    const newMarkers: Marker[] = [];

    stops.forEach((stop, index) => {
        const isTarget = index === activeStopIndex;
        const isCompleted = index < activeStopIndex;

        const container = document.createElement("button");
        container.type = "button";
        container.title = `Trạm đề xuất #${stop.stopNumber}: ${stop.station.properties.ten_tram}`;
        container.setAttribute(
            "aria-label",
            `Trạm đề xuất số ${stop.stopNumber}: ${stop.station.properties.ten_tram}`
        );

        container.style.position = "relative";
        container.style.display = "flex";
        container.style.alignItems = "center";
        container.style.justifyContent = "center";
        container.style.width = isTarget ? "34px" : "28px";
        container.style.height = isTarget ? "34px" : "28px";
        container.style.borderRadius = "9999px";
        container.style.border = "3px solid #ffffff";
        container.style.fontSize = isTarget ? "14px" : "12px";
        container.style.fontWeight = "800";
        container.style.color = "#ffffff";
        container.style.cursor = "pointer";
        container.style.boxShadow = isTarget
            ? "0 0 0 5px rgba(16, 185, 129, 0.35), 0 6px 14px rgba(0,0,0,0.28)"
            : "0 4px 10px rgba(0,0,0,0.22)";
        container.style.backgroundColor = isCompleted
            ? "#9ca3af"
            : isTarget
              ? "#059669"
              : "#2563eb";
        container.style.zIndex = isTarget ? "5" : "2";
        container.style.transition = "transform 0.15s ease";

        container.textContent = String(stop.stopNumber);

        container.addEventListener("mouseenter", () => {
            container.style.transform = "scale(1.12)";
        });
        container.addEventListener("mouseleave", () => {
            container.style.transform = "scale(1)";
        });
        container.addEventListener("click", (event) => {
            event.stopPropagation();
            onStationSelect?.(stop.station);
        });

        const marker = new Marker({
            element: container,
            anchor: "center",
        })
            .setLngLat(stop.station.geometry.coordinates)
            .addTo(map);

        newMarkers.push(marker);
    });

    markersByMap.set(map, newMarkers);
}

