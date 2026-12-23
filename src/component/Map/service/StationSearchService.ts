import type {
    StationFeatureCollection,
} from "@/src/types/station";

const BACKEND_API_URL =
    process.env.NEXT_PUBLIC_BACKEND_API_URL ||
    "http://localhost:3001";

export async function searchStations(
    keyword: string,
    signal?: AbortSignal
): Promise<StationFeatureCollection> {
    const trimmedKeyword = keyword.trim();

    if (!trimmedKeyword) {
        return {
            type: "FeatureCollection",
            features: [],
        };
    }

    const params = new URLSearchParams({
        keyword: trimmedKeyword,
    });

    const response = await fetch(
        `${BACKEND_API_URL}/stations/search?${params.toString()}`,
        { signal }
    );

    if (!response.ok) {
        throw new Error("Không thể tìm kiếm trạm sạc.");
    }

    return response.json() as Promise<StationFeatureCollection>;
}