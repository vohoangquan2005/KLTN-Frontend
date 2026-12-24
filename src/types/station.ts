export interface StationPileSpec {
    cong_suat_kw: number;
    so_cong_sac: number;
}

export interface PowerOption {
    power_kw: number;
    station_count: number;
}

export interface StationProperties {
    id: string;
    source_key: string;
    ten_tram: string;
    dia_chi: string;
    kinh_do: number;
    vi_do: number;
    distance_m?: number;
    matched_ports?: number;
    pile_specs?: StationPileSpec[];
    total_ports?: number;
}

export interface StationFeature {
    type: "Feature";
    geometry: {
        type: "Point";
        coordinates: [number, number];
    };
    properties: StationProperties;
}

export interface StationFeatureCollection {
    type: "FeatureCollection";
    features: StationFeature[];
}
