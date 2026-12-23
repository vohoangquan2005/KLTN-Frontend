// Gọi API lấy tuyến đường và trạm sạc
import type {
    RouteGeometry,
    RouteResponse,
} from "@/src/types/route";

import type {
    StationFeatureCollection,
} from "@/src/types/station";

// API Geoapify
const ROUTING_API_URL =
    "https://api.geoapify.com/v1/routing";

// Backend NestJS
const BACKEND_API_URL = process.env.NEXT_PUBLIC_BACKEND_API_URL || "http://localhost:3001";

/**
 * Tính toán tuyến đường giữa hai địa điểm
 */
export async function fetchRoute(
    origin: { lat: number; lon: number },
    destination: { lat: number; lon: number },
    apiKey: string
): Promise<RouteResponse> {
    const waypoints = [
        `${origin.lat},${origin.lon}`,
        `${destination.lat},${destination.lon}`,
    ].join("|");

    const params = new URLSearchParams({
        waypoints,
        mode: "drive",
        apiKey,
    });

    const response = await fetch(
        `${ROUTING_API_URL}?${params.toString()}`
    );

    if (!response.ok) {
        throw new Error(
            `Không thể tính tuyến đường. Mã lỗi: ${response.status}`
        );
    }

    return (await response.json()) as RouteResponse;
}

/**
 * Tìm các trạm sạc nằm gần tuyến đường
 */
export async function fetchStationsAlongRoute(
    geometry: RouteGeometry,
    radius: number
): Promise<StationFeatureCollection> {
    const response = await fetch(
        `${BACKEND_API_URL}/stations/along-route`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                geometry,
                radius,
            }),
        }
    );

    if (!response.ok) {
        const detail = await response.text().catch(() => "");
        throw new Error(`Không thể tìm trạm sạc dọc tuyến (${response.status}). ${detail}`);
    }

    return (await response.json()) as StationFeatureCollection;
}
