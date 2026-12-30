
"use client";

import {
    forwardRef,
    useEffect,
    useImperativeHandle,
    useRef,
} from "react";

import {
    LocateFixed,
    LoaderCircle,
} from "lucide-react";

import {
    Marker,
    type Map as MapLibreMap,
} from "maplibre-gl";

import { useGeolocation } from "../hooks/useGeolocation";

import type { CurrentLocation } from "@/src/types/location";

export interface CurrentLocationButtonRef {
    locate: () => void;
}

interface CurrentLocationButtonProps {
    map: MapLibreMap | null;
    onLocationFound: (location: CurrentLocation) => void;
    onNotification: (
        type: "success" | "error" | "warning" | "info",
        message: string,
        duration?: number
    ) => void;
}

const CurrentLocationButton = forwardRef<
    CurrentLocationButtonRef,
    CurrentLocationButtonProps
>(function CurrentLocationButton(
    {
        map,
        onLocationFound,
        onNotification,
    },
    ref
) {
    const {
        location,
        loading,
        error,
        getCurrentLocation,
    } = useGeolocation();

    useImperativeHandle(
        ref,
        () => ({
            locate: () => {
                getCurrentLocation();
            },
        }),
        [getCurrentLocation]
    );

    const markerRef = useRef<Marker | null>(null);

    // Khi lấy được vị trí
    useEffect(() => {
        if (!location || !map) return;

        markerRef.current?.remove();

        const marker = new Marker({
            color: "#2563eb",
            scale: 1.2,
        })
            .setLngLat([
                location.longitude,
                location.latitude,
            ])
            .addTo(map);

        markerRef.current = marker;

        map.flyTo({
            center: [
                location.longitude,
                location.latitude,
            ],
            zoom: 15,
            speed: 1.2,
            essential: true,
        });

        onLocationFound(location);
    }, [location, map, onLocationFound]);

    // Hiển thị lỗi
    useEffect(() => {
        if (error) {
            onNotification("error", error, 4000);
        }
    }, [error, onNotification]);

    // Xóa marker khi component bị hủy
    useEffect(() => {
        return () => {
            markerRef.current?.remove();
            markerRef.current = null;
        };
    }, []);

    return (
        <button
            type="button"
            onClick={getCurrentLocation}
            disabled={loading || !map}
            title="Vị trí hiện tại"
            className="
                absolute right-[10px] top-[116px] z-20
                flex h-[29px] w-[29px] items-center justify-center
                rounded bg-white text-gray-700 shadow-md
                ring-1 ring-black/10
                transition hover:bg-gray-100
                disabled:cursor-not-allowed
                disabled:opacity-60
            "
        >
            {loading ? (
                <LoaderCircle
                    size={16}
                    className="animate-spin"
                />
            ) : (
                <LocateFixed size={16} />
            )}
        </button>
    );
});

export default CurrentLocationButton;
