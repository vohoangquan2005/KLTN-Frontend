import type {
    PowerOption,
    StationFeature,
    StationFeatureCollection,
} from "@/src/types/station";

const BACKEND_API_URL =
    process.env.NEXT_PUBLIC_BACKEND_API_URL ||
    "http://localhost:3001";

/**
 * Lấy danh sách các mức công suất hiện có
 */
export async function fetchPowerOptions(
    signal?: AbortSignal
): Promise<PowerOption[]> {
    const response = await fetch(
        `${BACKEND_API_URL}/stations/power-options`,
        { signal }
    );

    if (!response.ok) {
        throw new Error(
            "Không thể tải danh sách công suất."
        );
    }

    return response.json() as Promise<PowerOption[]>;
}

/**
 * Lọc danh sách trạm sạc theo công suất (kW)
 */
export async function fetchStationsByPower(
    powerKw: number,
    signal?: AbortSignal
): Promise<StationFeatureCollection> {
    const params = new URLSearchParams({
        power: String(powerKw),
    });

    const response = await fetch(
        `${BACKEND_API_URL}/stations/by-power?${params.toString()}`,
        { signal }
    );

    if (!response.ok) {
        throw new Error(
            "Không thể lọc trạm sạc theo công suất."
        );
    }

    return response.json() as Promise<StationFeatureCollection>;
}

/**
 * Lấy chi tiết trạm sạc kèm thông tin công suất và số cổng
 */
export async function fetchStationDetail(
    stationId: string | number,
    signal?: AbortSignal
): Promise<StationFeature> {
    const response = await fetch(
        `${BACKEND_API_URL}/stations/${encodeURIComponent(String(stationId))}`,
        { signal }
    );

    if (!response.ok) {
        throw new Error(
            "Không thể tải chi tiết công suất của trạm sạc."
        );
    }

    return response.json() as Promise<StationFeature>;
}

