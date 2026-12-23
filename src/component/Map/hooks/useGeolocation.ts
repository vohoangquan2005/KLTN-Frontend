// Hook để quản lý vị trí hiện tại của người dùng
"use client";

import { useCallback, useState } from "react";

import type { CurrentLocation } from "@/src/types/location";

interface UseGeolocationReturn {
    location: CurrentLocation | null;
    loading: boolean;
    error: string | null;
    getCurrentLocation: () => void;
}

export function useGeolocation(): UseGeolocationReturn {
    const [location, setLocation] =
        useState<CurrentLocation | null>(null);

    const [loading, setLoading] = useState(false);

    const [error, setError] = useState<string | null>(null);

    // Lấy vị trí hiện tại của người dùng
    const getCurrentLocation = useCallback(() => {
        // Kiểm tra trình duyệt có hỗ trợ Geolocation không
        if (!navigator.geolocation) {
            setError(
                "Trình duyệt không hỗ trợ xác định vị trí."
            );
            return;
        }

        setLoading(true);
        setError(null);

        navigator.geolocation.getCurrentPosition(
            (position) => {
                const currentLocation: CurrentLocation = {
                    latitude: position.coords.latitude,
                    longitude: position.coords.longitude,
                    accuracy: position.coords.accuracy,
                };

                setLocation(currentLocation);
                setLoading(false);
            },

            (geoError) => {
                let errorMessage =
                    "Không thể xác định vị trí hiện tại.";

                switch (geoError.code) {
                    case geoError.PERMISSION_DENIED:
                        errorMessage =
                            "Bạn chưa cấp quyền truy cập vị trí.";
                        break;

                    case geoError.POSITION_UNAVAILABLE:
                        errorMessage =
                            "Không thể xác định vị trí thiết bị.";
                        break;

                    case geoError.TIMEOUT:
                        errorMessage =
                            "Hết thời gian chờ lấy vị trí.";
                        break;
                }

                setError(errorMessage);
                setLoading(false);
            },

            {
                enableHighAccuracy: true,   //  Ưu tiên lấy vị trí có độ chính xác cao
                timeout: 10000,     // Chờ tối đa 10 giây
                maximumAge: 5000,   // Không sử dụng vị trí cũ quá 5 giây
            }
        );
    }, []);

    return {
        location,
        loading,
        error,
        getCurrentLocation,
    };
}
