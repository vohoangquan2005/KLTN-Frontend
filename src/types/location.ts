// Khung giới hạn địa lý (bounding box) trả về từ Geoapify
export interface LocationBbox {
    lon1: number;
    lat1: number;
    lon2: number;
    lat2: number;
}

// Một địa điểm trả về từ Geoapify
export interface LocationResult {
    place_id?: string;

    formatted: string;

    lat: number;
    lon: number;

    address_line1?: string;
    address_line2?: string;
    result_type?: string;

    // Thông tin địa giới hành chính
    city?: string;
    town?: string;
    village?: string;
    municipality?: string;

    city_district?: string;
    county?: string;
    district?: string;
    state?: string;

    suburb?: string;
    neighbourhood?: string;
    quarter?: string;

    postcode?: string;
    country?: string;

    bbox?: LocationBbox;
}

// Phản hồi từ Geoapify API
export interface GeoapifyResponse {
    results?: LocationResult[];
}

// Props của component tìm kiếm địa điểm
export interface LocationSearchProps {
    map: import("maplibre-gl").Map | null;
    onStationSelect?: (
        station: import("./station").StationFeature
    ) => void;
    onNotification?: (
        type: "success" | "error" | "warning" | "info",
        message: string,
        duration?: number
    ) => void;
    onFilterChange?: (active: boolean) => void;
}

// Tọa độ vị trí hiện tại của người dùng
export interface CurrentLocation {
    latitude: number;
    longitude: number;
    accuracy: number;
}
