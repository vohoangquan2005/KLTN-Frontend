export interface StationProperties {
    id: string;
    source_key: string;
    ten_tram: string;
    dia_chi: string;
    kinh_do: number;
    vi_do: number;
    distance_m?: number;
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
