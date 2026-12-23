
"use client";

import { useEffect } from "react";

import {
    Route,
    X,
    LoaderCircle,
    Search,
} from "lucide-react";

import type {
    RoutePlannerProps,
} from "@/src/types/navigation";

import RouteLocationInput from "./route/RouteLocationInput";
import RouteInfo from "./route/RouteInfo";
import RouteStationList from "./route/RouteStationList";

import {
    useRoutePlanner,
} from "../hooks/route/useRoutePlanner";

export default function RoutePlanner({
    map,
    onStationSelect,
    onNotification,
    navigationActive,
    onStartNavigation,
    onStopNavigation,
    onRouteGeometryChange,
    onDestinationChange,
    navigationProgress,
    navigationRouteGeometry,
}: RoutePlannerProps) {
    const {
        originQuery,
        setOriginQuery,

        destinationQuery,
        setDestinationQuery,

        destination,

        activeInput,
        setActiveInput,

        radius,
        setRadius,

        stations,
        routeInfo,
        routeGeometry,

        loadingRoute,
        loadingStations,
        loadingCurrentLocation,

        originSuggestions,
        destinationSuggestions,

        handleUseCurrentLocation,
        handleSelectPlace,
        handleClearRoute,
        handleFindRoute,
        handleSelectStation,
    } = useRoutePlanner({
        map,
        onStationSelect,
        onNotification,
        navigationActive,
        onStopNavigation,
        navigationRouteGeometry,
    });

    // ==========================================
    // 1. ĐỒNG BỘ GEOMETRY VỚI MAPVIEW
    // ==========================================

    useEffect(() => {
        onRouteGeometryChange(routeGeometry);
    }, [
        routeGeometry,
        onRouteGeometryChange,
    ]);

    // ==========================================
    // 2. ĐỒNG BỘ ĐIỂM ĐẾN VỚI MAPVIEW
    // ==========================================

    useEffect(() => {
        onDestinationChange(
            destination
                ? {
                    lat: destination.lat,
                    lon: destination.lon,
                }
                : null
        );
    }, [
        destination,
        onDestinationChange,
    ]);

    // ==========================================
    // 3. GIAO DIỆN
    // ==========================================

    return (
        <div className="absolute left-4 top-32 z-20 w-[380px] max-w-[calc(100%-32px)]">

            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl">

                {/* Header */}
                <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3">

                    <div className="flex items-center gap-2">
                        <Route className="h-5 w-5 text-blue-600" />

                        <h2 className="font-semibold text-gray-800">
                            Lập kế hoạch tuyến đường
                        </h2>
                    </div>

                    <button
                        type="button"
                        onClick={handleClearRoute}
                        className="rounded-lg p-1.5 text-gray-500 transition hover:bg-gray-100 hover:text-red-500"
                        title="Xóa hành trình"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                {/* Nội dung */}
                <div className="space-y-4 p-4">

                    {/* Điểm xuất phát */}
                    <RouteLocationInput
                        label="Điểm xuất phát"
                        placeholder="Nhập điểm xuất phát"
                        value={originQuery}
                        onChange={setOriginQuery}
                        active={activeInput === "origin"}
                        onFocus={() => setActiveInput("origin")}
                        suggestions={originSuggestions.suggestions}
                        loading={originSuggestions.loading}
                        onSelect={(place) =>
                            handleSelectPlace(place, "origin")
                        }
                        showCurrentLocation
                        onUseCurrentLocation={handleUseCurrentLocation}
                        loadingCurrentLocation={loadingCurrentLocation}
                    />

                    {/* Điểm đến */}
                    <RouteLocationInput
                        label="Điểm đến"
                        placeholder="Nhập điểm đến"
                        value={destinationQuery}
                        onChange={setDestinationQuery}
                        active={activeInput === "destination"}
                        onFocus={() => setActiveInput("destination")}
                        suggestions={destinationSuggestions.suggestions}
                        loading={destinationSuggestions.loading}
                        onSelect={(place) =>
                            handleSelectPlace(place, "destination")
                        }
                    />

                    {/* Bán kính tìm trạm */}
                    <div>
                        <label className="mb-2 block text-sm font-medium text-gray-700">
                            Bán kính tìm trạm sạc
                        </label>

                        <select
                            value={radius}
                            onChange={(event) =>
                                setRadius(Number(event.target.value))
                            }
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 outline-none focus:border-blue-500"
                        >
                            <option value={1000}>1 km</option>
                            <option value={3000}>3 km</option>
                            <option value={5000}>5 km</option>
                            <option value={10000}>10 km</option>
                            <option value={20000}>20 km</option>
                        </select>
                    </div>

                    {/* Tìm tuyến đường */}
                    <button
                        type="button"
                        onClick={handleFindRoute}
                        disabled={loadingRoute || loadingStations}
                        className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {loadingRoute ? (
                            <>
                                <LoaderCircle className="h-4 w-4 animate-spin" />
                                Đang tìm tuyến đường...
                            </>
                        ) : (
                            <>
                                <Search className="h-4 w-4" />
                                Tìm tuyến đường
                            </>
                        )}
                    </button>

                    {/* Trạng thái cập nhật trạm */}
                    {loadingStations && (
                        <div className="flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-700">
                            <LoaderCircle className="h-4 w-4 animate-spin" />

                            <span>
                                Đang cập nhật trạm sạc dọc tuyến đường...
                            </span>
                        </div>
                    )}

                    {/* Thông tin tuyến đường */}
                    {routeInfo && (
                        <RouteInfo
                            routeInfo={routeInfo}
                            navigationActive={navigationActive}
                            navigationProgress={navigationProgress}
                            onStartNavigation={onStartNavigation}
                            onStopNavigation={onStopNavigation}
                        />
                    )}

                    {/* Danh sách trạm sạc */}
                    {(stations.length > 0 || loadingStations) && (
                        <RouteStationList
                            stations={stations}
                            loading={loadingStations}
                            onSelectStation={handleSelectStation}
                        />
                    )}
                </div>
            </div>
        </div>
    );
}
