// Một địa điểm trả về từ Geoapify
export interface LocationResult {
    place_id?: string;

    formatted: string;

    lat: number;
    lon: number;

    address_line1?: string;
    address_line2?: string;

    // Thông tin địa giới hành chính
    city?: string;
    town?: string;
    village?: string;
    municipality?: string;

    county?: string;
    district?: string;
    state?: string;

    suburb?: string;
    neighbourhood?: string;
    quarter?: string;

    postcode?: string;
    country?: string;
}

// Phản hồi từ Geoapify API
export interface GeoapifyResponse {
    results?: LocationResult[];
}

// Props của component tìm kiếm địa điểm
export interface LocationSearchProps {
    map: import("maplibre-gl").Map | null;
}

// Tọa độ vị trí hiện tại của người dùng
export interface CurrentLocation {
    latitude: number;
    longitude: number;
    accuracy: number;
}
