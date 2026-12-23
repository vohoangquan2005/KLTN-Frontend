
import type { Feature, FeatureCollection } from "geojson";

// Một cặp tọa độ [longitude, latitude]
export type RoutePosition = [number, number];

// Hình học tuyến đường
export type RouteGeometry =
    | {
        type: "LineString";
        coordinates: RoutePosition[];
    }
    | {
        type: "MultiLineString";
        coordinates: RoutePosition[][];
    };

// Thông tin tuyến đường từ Geoapify
export interface RouteProperties {
    distance?: number;
    time?: number;
}

// Một tuyến đường
export type RouteFeature = Feature<
    RouteGeometry,
    RouteProperties
>;

// Phản hồi từ Geoapify Routing API
export type RouteResponse = FeatureCollection<
    RouteGeometry,
    RouteProperties
>;

// Thông tin hành trình hiển thị trên giao diện
export interface RouteInfo {
    distance: number;
    time: number;
}
