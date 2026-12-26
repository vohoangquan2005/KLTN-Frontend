"use client";

import { useState } from "react";

import {
    BatteryCharging,
    Zap,
    MapPin,
    Navigation,
    CheckCircle2,
    AlertTriangle,
    RefreshCw,
    X,
    ChevronRight,
    LoaderCircle,
} from "lucide-react";

import type { StationFeature } from "@/src/types/station";
import type {
    BatteryInfo,
    RecommendationPlan,
} from "@/src/component/Map/utils/StationRecommendationUtils";
import {
    formatDistanceMeters,
} from "@/src/component/Map/utils/StationRecommendationUtils";
import {
    formatPowerKw,
} from "@/src/component/Map/utils/PowerUtils";

interface StationRecommendationPanelProps {
    batteryInfo: BatteryInfo | null;
    plan: RecommendationPlan | null;
    activeStopIndex: number;
    liveDistanceToTargetM: number | null;
    isOpen: boolean;
    loading: boolean;
    onOpen: () => void;
    onClose: () => void;
    onSubmit: (info: BatteryInfo) => void;
    onClear: () => void;
    onAdvanceStop: () => void;
    onSelectStation: (station: StationFeature) => void;
}

export default function StationRecommendationPanel({
    batteryInfo,
    plan,
    activeStopIndex,
    liveDistanceToTargetM,
    isOpen,
    loading,
    onOpen,
    onClose,
    onSubmit,
    onClear,
    onAdvanceStop,
    onSelectStation,
}: StationRecommendationPanelProps) {
    const [batteryPercentInput, setBatteryPercentInput] = useState(
        batteryInfo ? String(batteryInfo.batteryPercent) : ""
    );
    const [remainingRangeInput, setRemainingRangeInput] = useState(
        batteryInfo ? String(batteryInfo.remainingRangeKm) : ""
    );
    const [fullRangeInput, setFullRangeInput] = useState(
        batteryInfo ? String(batteryInfo.fullRangeKm) : ""
    );
    const [formError, setFormError] = useState("");

    const handleOpenForm = () => {
        if (batteryInfo) {
            setBatteryPercentInput(String(batteryInfo.batteryPercent));
            setRemainingRangeInput(String(batteryInfo.remainingRangeKm));
            setFullRangeInput(String(batteryInfo.fullRangeKm));
        }
        setFormError("");
        onOpen();
    };

    const parsedBatteryPercent = Number(batteryPercentInput);
    const parsedFullRange = Number(fullRangeInput);
    const suggestedRemainingKm =
        batteryPercentInput.trim() !== "" &&
        fullRangeInput.trim() !== "" &&
        Number.isFinite(parsedBatteryPercent) &&
        Number.isFinite(parsedFullRange) &&
        parsedBatteryPercent >= 0 &&
        parsedBatteryPercent <= 100 &&
        parsedFullRange > 0
            ? Math.round((parsedBatteryPercent / 100) * parsedFullRange * 10) / 10
            : null;

    const handleSubmit = (event: React.FormEvent) => {
        event.preventDefault();

        const percent = Number(batteryPercentInput);
        const remainingKm = Number(remainingRangeInput);
        const fullKm = Number(fullRangeInput);

        if (
            batteryPercentInput.trim() === "" ||
            !Number.isFinite(percent) ||
            percent < 0 ||
            percent > 100
        ) {
            setFormError("Phần trăm pin còn lại phải nằm trong khoảng từ 0% đến 100%.");
            return;
        }

        if (
            remainingRangeInput.trim() === "" ||
            !Number.isFinite(remainingKm) ||
            remainingKm <= 0
        ) {
            setFormError("Quãng đường còn lại dự kiến phải lớn hơn 0 km.");
            return;
        }

        if (
            fullRangeInput.trim() === "" ||
            !Number.isFinite(fullKm) ||
            fullKm <= 0
        ) {
            setFormError("Quãng đường khi đầy 100% pin phải lớn hơn 0 km.");
            return;
        }

        if (remainingKm > fullKm) {
            setFormError(
                "Quãng đường còn lại không thể lớn hơn quãng đường khi đầy 100% pin."
            );
            return;
        }

        setFormError("");
        onSubmit({
            batteryPercent: percent,
            remainingRangeKm: remainingKm,
            fullRangeKm: fullKm,
        });
    };

    const currentStop =
        plan && plan.stops.length > 0 && activeStopIndex < plan.stops.length
            ? plan.stops[activeStopIndex]
            : null;

    const hasNextStop =
        plan !== null && activeStopIndex + 1 < plan.stops.length;

    return (
        <div className="mt-4 space-y-3">
            {/* Nút mở form đề xuất trạm sạc */}
            {!isOpen && !plan && (
                <button
                    type="button"
                    onClick={handleOpenForm}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
                >
                    <BatteryCharging size={18} />
                    Đề xuất trạm sạc
                </button>
            )}

            {/* Form nhập / cập nhật thông tin pin */}
            {isOpen && (
                <form
                    onSubmit={handleSubmit}
                    className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4"
                >
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <BatteryCharging
                                size={18}
                                className="text-emerald-600"
                            />
                            <h3 className="text-sm font-bold text-gray-800">
                                {plan
                                    ? "Cập nhật thông tin pin"
                                    : "Thông tin pin hiện tại"}
                            </h3>
                        </div>

                        <button
                            type="button"
                            onClick={onClose}
                            title="Đóng form"
                            aria-label="Đóng form"
                            className="flex h-7 w-7 items-center justify-center rounded-md text-gray-500 transition hover:bg-white hover:text-gray-800"
                        >
                            <X size={16} />
                        </button>
                    </div>

                    {/* Phần trăm pin còn lại */}
                    <div>
                        <label className="mb-1 block text-xs font-medium text-gray-700">
                            Phần trăm pin còn lại (%)
                        </label>
                        <input
                            type="number"
                            min={0}
                            max={100}
                            step="any"
                            value={batteryPercentInput}
                            onChange={(e) => setBatteryPercentInput(e.target.value)}
                            placeholder="Ví dụ: 35"
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                        />
                    </div>

                    {/* Quãng đường khi đầy 100% pin */}
                    <div>
                        <label className="mb-1 block text-xs font-medium text-gray-700">
                            Quãng đường dự kiến khi đầy 100% pin (km)
                        </label>
                        <input
                            type="number"
                            min={1}
                            step="any"
                            value={fullRangeInput}
                            onChange={(e) => setFullRangeInput(e.target.value)}
                            placeholder="Ví dụ: 350"
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                        />
                    </div>

                    {/* Quãng đường còn lại dự kiến */}
                    <div>
                        <div className="mb-1 flex items-center justify-between gap-2">
                            <label className="text-xs font-medium text-gray-700">
                                Quãng đường còn lại có thể đi (km)
                            </label>

                            {suggestedRemainingKm !== null && (
                                <button
                                    type="button"
                                    onClick={() =>
                                        setRemainingRangeInput(
                                            String(suggestedRemainingKm)
                                        )
                                    }
                                    className="text-[11px] font-semibold text-emerald-700 underline hover:text-emerald-800"
                                >
                                    Gợi ý: {suggestedRemainingKm} km
                                </button>
                            )}
                        </div>
                        <input
                            type="number"
                            min={0.1}
                            step="any"
                            value={remainingRangeInput}
                            onChange={(e) => setRemainingRangeInput(e.target.value)}
                            placeholder="Ví dụ: 110"
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                        />
                    </div>

                    {formError && (
                        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600">
                            {formError}
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={loading}
                        className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {loading ? (
                            <>
                                <LoaderCircle size={16} className="animate-spin" />
                                Đang tính toán...
                            </>
                        ) : plan ? (
                            <>
                                <RefreshCw size={16} />
                                Cập nhật thông tin
                            </>
                        ) : (
                            <>
                                <BatteryCharging size={16} />
                                Tìm trạm sạc đề xuất
                            </>
                        )}
                    </button>
                </form>
            )}

            {/* Kết quả đề xuất trạm sạc */}
            {plan && (
                <div className="space-y-3 rounded-xl border border-gray-200 bg-white p-3.5 shadow-sm">
                    {/* Header */}
                    <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                            {plan.status === "destination_reachable" ? (
                                <CheckCircle2
                                    size={18}
                                    className="shrink-0 text-emerald-600"
                                />
                            ) : plan.status === "ok" ? (
                                <BatteryCharging
                                    size={18}
                                    className="shrink-0 text-emerald-600"
                                />
                            ) : (
                                <AlertTriangle
                                    size={18}
                                    className="shrink-0 text-amber-500"
                                />
                            )}

                            <h3 className="text-sm font-bold text-gray-800">
                                Đề xuất trạm sạc
                            </h3>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                            {!isOpen && (
                                <button
                                    type="button"
                                    onClick={handleOpenForm}
                                    className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-100"
                                    title="Cập nhật thông tin pin"
                                >
                                    <RefreshCw size={12} />
                                    Cập nhật thông tin
                                </button>
                            )}

                            <button
                                type="button"
                                onClick={onClear}
                                title="Xóa đề xuất trạm sạc"
                                aria-label="Xóa đề xuất trạm sạc"
                                className="flex h-6 w-6 items-center justify-center rounded-md text-gray-400 transition hover:bg-red-50 hover:text-red-600"
                            >
                                <X size={15} />
                            </button>
                        </div>
                    </div>

                    {/* Thông tin pin đang dùng */}
                    {batteryInfo && (
                        <div className="flex flex-wrap gap-1.5 text-[11px]">
                            <span className="rounded-full bg-gray-100 px-2.5 py-0.5 font-medium text-gray-700">
                                Pin: {batteryInfo.batteryPercent}%
                            </span>
                            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-700">
                                Còn lại: {batteryInfo.remainingRangeKm} km
                            </span>
                            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 font-medium text-blue-700">
                                Đầy 100%: {batteryInfo.fullRangeKm} km
                            </span>
                        </div>
                    )}

                    {/* Thông báo trạng thái kế hoạch */}
                    <p
                        className={`rounded-lg px-3 py-2 text-xs leading-relaxed ${
                            plan.status === "no_station_in_range"
                                ? "bg-red-50 text-red-700"
                                : plan.status === "partial"
                                  ? "bg-amber-50 text-amber-800"
                                  : "bg-emerald-50 text-emerald-800"
                        }`}
                    >
                        {plan.message}
                    </p>

                    {/* Trạm mục tiêu hiện tại */}
                    {currentStop && (
                        <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-bold uppercase tracking-wide text-emerald-700">
                                    Đang hướng đến trạm #{currentStop.stopNumber}
                                </span>

                                {liveDistanceToTargetM !== null && (
                                    <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white">
                                        Còn {formatDistanceMeters(liveDistanceToTargetM)}
                                    </span>
                                )}
                            </div>

                            <button
                                type="button"
                                onClick={() => onSelectStation(currentStop.station)}
                                className="mt-1.5 flex w-full items-start gap-2 text-left"
                            >
                                <MapPin
                                    size={16}
                                    className="mt-0.5 shrink-0 text-emerald-600"
                                />
                                <div className="min-w-0 flex-1">
                                    <p className="text-sm font-bold text-gray-900">
                                        {currentStop.station.properties.ten_tram}
                                    </p>
                                    <p className="mt-0.5 line-clamp-2 text-xs text-gray-600">
                                        {currentStop.station.properties.dia_chi}
                                    </p>
                                </div>
                            </button>

                            {hasNextStop && (
                                <button
                                    type="button"
                                    onClick={onAdvanceStop}
                                    className="mt-2.5 flex w-full items-center justify-center gap-1 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-emerald-700 shadow-sm ring-1 ring-emerald-200 transition hover:bg-emerald-100"
                                >
                                    Đã sạc xong — sang trạm #{currentStop.stopNumber + 1}
                                    <ChevronRight size={14} />
                                </button>
                            )}
                        </div>
                    )}

                    {/* Danh sách tất cả các trạm đề xuất */}
                    {plan.stops.length > 0 && (
                        <div className="space-y-2">
                            <p className="text-xs font-semibold text-gray-600">
                                Lộ trình dừng sạc ({plan.stops.length} trạm)
                            </p>

                            <div className="space-y-2">
                                {plan.stops.map((stop, index) => {
                                    const isTarget = index === activeStopIndex;
                                    const isCompleted = index < activeStopIndex;

                                    return (
                                        <button
                                            key={stop.station.properties.id}
                                            type="button"
                                            onClick={() => onSelectStation(stop.station)}
                                            className={`flex w-full items-start gap-2.5 rounded-lg border p-2.5 text-left transition ${
                                                isTarget
                                                    ? "border-emerald-400 bg-emerald-50/40"
                                                    : isCompleted
                                                      ? "border-gray-200 bg-gray-50 opacity-70"
                                                      : "border-gray-200 bg-white hover:border-blue-400 hover:bg-blue-50"
                                            }`}
                                        >
                                            <span
                                                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${
                                                    isCompleted
                                                        ? "bg-gray-400"
                                                        : isTarget
                                                          ? "bg-emerald-600"
                                                          : "bg-blue-600"
                                                }`}
                                            >
                                                {stop.stopNumber}
                                            </span>

                                            <div className="min-w-0 flex-1">
                                                <p className="truncate text-xs font-bold text-gray-800">
                                                    {stop.station.properties.ten_tram}
                                                </p>

                                                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-gray-500">
                                                    <span className="inline-flex items-center gap-0.5 font-medium text-blue-600">
                                                        <Navigation size={11} />
                                                        {formatDistanceMeters(stop.legDistanceM)}
                                                        {stop.rangeBasis === "remaining"
                                                            ? ` / ${stop.budgetRangeKm} km còn lại`
                                                            : ` / ${stop.budgetRangeKm} km (đầy 100%)`}
                                                    </span>

                                                    {stop.maxPowerKw !== undefined && (
                                                        <span className="inline-flex items-center gap-0.5 text-emerald-700">
                                                            <Zap size={11} />
                                                            {formatPowerKw(stop.maxPowerKw)}
                                                            {stop.totalPorts !== undefined
                                                                ? ` • ${stop.totalPorts} cổng`
                                                                : ""}
                                                        </span>
                                                    )}
                                                </div>

                                                <p className="mt-0.5 text-[10px] text-gray-400">
                                                    Cách tuyến {formatDistanceMeters(stop.offRouteM)}
                                                    {isCompleted
                                                        ? " • Đã đi qua"
                                                        : isTarget
                                                          ? " • Mục tiêu hiện tại"
                                                          : " • Đề xuất tiếp theo"}
                                                </p>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

