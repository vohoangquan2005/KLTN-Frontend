"use client";

import {
    forwardRef,
    useEffect,
    useImperativeHandle,
} from "react";

import {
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
import StationRecommendationPanel from "./route/StationRecommendationPanel";

import {
    useRoutePlanner,
} from "../hooks/route/useRoutePlanner";
import {
    useStationRecommendation,
} from "../hooks/route/useStationRecommendation";

export interface RoutePlannerRef {
    clearRoute: () => void;
    findRouteByPlaces: (
        originPlace: import("@/src/types/location").LocationResult,
        destinationPlace: import("@/src/types/location").LocationResult
    ) => Promise<void>;
}

const RoutePlanner = forwardRef<RoutePlannerRef, RoutePlannerProps>(
    function RoutePlanner(
        {
            map,
            onStationSelect,
            onNotification,
            navigationActive,
            onStartNavigation,
            onStopNavigation,
            onRouteGeometryChange,
            onDestinationChange,
            navigationProgress,
            navigationPosition,
            navigationRouteGeometry,
            onRouteActiveChange,
        },
        ref
    ) {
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
        findRouteByPlaces,
        handleSelectStation,
    } = useRoutePlanner({
        map,
        onStationSelect,
        onNotification,
        navigationActive,
        onStopNavigation,
        navigationRouteGeometry,
    });

    const recommendation = useStationRecommendation({
        map,
        routeGeometry,
        stations,
        loadingStations,
        navigationActive,
        navigationProgress,
        navigationPosition,
        onStationSelect: handleSelectStation,
        onNotification,
    });

    useImperativeHandle(ref, () => ({
        clearRoute: handleClearRoute,
        findRouteByPlaces,
    }));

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
    // 2. ĐỒNG BỘ TRẠNG THÁI TUYẾN ĐƯỜNG VỚI SIDEBAR
    // ==========================================

    useEffect(() => {
        onRouteActiveChange?.(
            Boolean(routeGeometry || stations.length > 0)
        );
    }, [
        routeGeometry,
        stations.length,
        onRouteActiveChange,
    ]);

    // ==========================================
    // 3. ĐỒNG BỘ ĐIỂM ĐẾN VỚI MAPVIEW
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
    // 4. GIAO DIỆN
    // ==========================================

    const hasInput =
        Boolean(originQuery || destinationQuery || routeGeometry);

    return (
        <div className="space-y-4">
            <p className="text-xs text-gray-500">
                Chọn điểm đi, điểm đến và bán kính để tìm tuyến đường cùng các trạm sạc nằm dọc tuyến.
            </p>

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

            {/* Nút tìm tuyến đường và xóa hành trình */}
            <div className="flex items-center gap-2">
                <button
                    type="button"
                    onClick={() => void handleFindRoute()}
                    disabled={loadingRoute || loadingStations}
                    className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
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

                {hasInput && (
                    <button
                        type="button"
                        onClick={handleClearRoute}
                        title="Xóa hành trình"
                        aria-label="Xóa hành trình"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-600 transition hover:bg-red-50 hover:text-red-600"
                    >
                        <X className="h-5 w-5" />
                    </button>
                )}
            </div>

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

            {/* Đề xuất trạm sạc khi đang dẫn đường */}
            {navigationActive && routeGeometry && (
                <StationRecommendationPanel
                    batteryInfo={recommendation.batteryInfo}
                    plan={recommendation.plan}
                    activeStopIndex={recommendation.activeStopIndex}
                    liveDistanceToTargetM={
                        recommendation.liveDistanceToTargetM
                    }
                    isOpen={recommendation.isFormOpen}
                    loading={recommendation.loading}
                    onOpen={() => recommendation.setIsFormOpen(true)}
                    onClose={() => recommendation.setIsFormOpen(false)}
                    onSubmit={recommendation.handleSubmit}
                    onClear={recommendation.clearRecommendation}
                    onAdvanceStop={recommendation.handleAdvanceStop}
                    onSelectStation={handleSelectStation}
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
    );
});

export default RoutePlanner;
