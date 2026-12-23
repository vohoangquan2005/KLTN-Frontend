// Hiển thị ô nhập vị trí cho tuyến đường, gợi ý địa điểm và tùy chọn sử dụng vị trí hiện tại
"use client";

import {
    MapPin,
    Navigation,
    LoaderCircle,
} from "lucide-react";

import type { LocationResult } from "@/src/types/location";

interface RouteLocationInputProps {
    label: string;
    placeholder: string;

    value: string;
    onChange: (value: string) => void;

    suggestions: LocationResult[];
    loading: boolean;

    onSelect: (location: LocationResult) => void;

    active: boolean;
    onFocus: () => void;

    showCurrentLocation?: boolean;
    loadingCurrentLocation?: boolean;
    onUseCurrentLocation?: () => void;
}

export default function RouteLocationInput({
    label,
    placeholder,
    value,
    onChange,
    suggestions,
    loading,
    onSelect,
    active,
    onFocus,
    showCurrentLocation = false,
    loadingCurrentLocation = false,
    onUseCurrentLocation,
}: RouteLocationInputProps) {
    return (
        <div className="relative">
            <label className="mb-2 block text-sm font-medium text-gray-700">
                {label}
            </label>

            <div
                className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 transition ${
                    active
                        ? "border-blue-500 ring-2 ring-blue-100"
                        : "border-gray-300"
                }`}
            >
                <MapPin
                    size={18}
                    className="shrink-0 text-gray-500"
                />

                <input
                    type="text"
                    value={value}
                    placeholder={placeholder}
                    onChange={(event) => onChange(event.target.value)}
                    onFocus={onFocus}
                    className="min-w-0 flex-1 bg-transparent text-sm font-medium text-gray-900 placeholder:text-gray-400 outline-none"
                />

                {loading && (
                    <LoaderCircle
                        size={17}
                        className="animate-spin text-blue-500"
                    />
                )}
            </div>

            {showCurrentLocation && (
                <button
                    type="button"
                    onClick={onUseCurrentLocation}
                    disabled={loadingCurrentLocation}
                    className="mt-2 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-blue-600 transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {loadingCurrentLocation ? (
                        <LoaderCircle
                            size={17}
                            className="animate-spin"
                        />
                    ) : (
                        <Navigation size={17} />
                    )}

                    <span>
                        {loadingCurrentLocation
                            ? "Đang lấy vị trí..."
                            : "Sử dụng vị trí hiện tại"}
                    </span>
                </button>
            )}

            {active && suggestions.length > 0 && (
                <div className="absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded-lg border border-gray-200 bg-white shadow-lg">
                    {suggestions.map((location, index) => (
                        <button
                            key={location.place_id ?? `${location.lat}-${location.lon}-${index}`}
                            type="button"
                            onClick={() => onSelect(location)}
                            className="flex w-full items-start gap-3 border-b border-gray-100 px-3 py-3 text-left last:border-b-0 hover:bg-gray-50"
                        >
                            <MapPin
                                size={17}
                                className="mt-0.5 shrink-0 text-gray-400"
                            />

                            <span className="min-w-0">
                                <span className="block text-sm font-medium text-gray-900">
                                    {location.address_line1 ||
                                        location.formatted}
                                </span>

                                {location.address_line2 && (
                                    <span className="mt-0.5 block text-xs text-gray-500">
                                        {location.address_line2}
                                    </span>
                                )}
                            </span>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
