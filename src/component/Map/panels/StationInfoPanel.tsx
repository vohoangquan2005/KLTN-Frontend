// Hiển thị thông tin chi tiết trạm sạc
"use client";

import {
    useCallback,
    useEffect,
    useState,
} from "react";

import {
    MapPin,
    Zap,
    PlugZap,
    LoaderCircle,
    RotateCcw,
} from "lucide-react";

import type {
    StationFeature,
    StationPileSpec,
} from "@/src/types/station";

import {
    fetchStationDetail,
} from "@/src/component/Map/service/StationPowerService";

import {
    formatPowerKw,
    getPowerTier,
} from "@/src/component/Map/utils/PowerUtils";

interface StationInfoPanelProps {
    station: StationFeature;
    onClose: () => void;
}

export default function StationInfoPanel({
    station,
    onClose,
}: StationInfoPanelProps) {
    const stationId = station.properties.id;

    const [pileSpecs, setPileSpecs] =
        useState<StationPileSpec[]>(
            station.properties.pile_specs ?? []
        );

    const [totalPorts, setTotalPorts] =
        useState<number>(
            station.properties.total_ports ?? 0
        );

    const [loadingSpecs, setLoadingSpecs] = useState(
        station.properties.pile_specs === undefined
    );

    const [specsError, setSpecsError] = useState("");

    const loadDetail = useCallback(
        async (signal?: AbortSignal) => {
            setLoadingSpecs(true);
            setSpecsError("");

            try {
                const detail = await fetchStationDetail(
                    stationId,
                    signal
                );

                if (signal?.aborted) return;

                const specs = detail.properties.pile_specs ?? [];
                const ports =
                    detail.properties.total_ports ??
                    specs.reduce(
                        (sum, item) => sum + item.so_cong_sac,
                        0
                    );

                setPileSpecs(specs);
                setTotalPorts(ports);
            } catch (error) {
                if (
                    error instanceof Error &&
                    error.name === "AbortError"
                ) {
                    return;
                }

                setPileSpecs([]);
                setTotalPorts(0);
                setSpecsError(
                    error instanceof Error
                        ? error.message
                        : "Không thể tải thông tin công suất."
                );
            } finally {
                if (!signal?.aborted) {
                    setLoadingSpecs(false);
                }
            }
        },
        [stationId]
    );

    useEffect(() => {
        const controller = new AbortController();

        setPileSpecs(station.properties.pile_specs ?? []);
        setTotalPorts(station.properties.total_ports ?? 0);

        void loadDetail(controller.signal);

        return () => {
            controller.abort();
        };
    }, [
        stationId,
        station.properties.pile_specs,
        station.properties.total_ports,
        loadDetail,
    ]);

    return (
        <div
            className="
                absolute top-0 right-0 z-40
                h-full w-[380px] max-w-[90vw]
                bg-white shadow-2xl
                overflow-y-auto
                border-l border-gray-200
            "
        >
            {/* Header */}
            <div
                className="
                    sticky top-0 z-10
                    flex items-center justify-between
                    bg-white border-b border-gray-200
                    px-5 py-4
                "
            >
                <h2 className="text-lg font-bold text-gray-800">
                    Thông tin trạm sạc
                </h2>

                <button
                    type="button"
                    onClick={onClose}
                    className="
                        flex items-center justify-center
                        w-9 h-9
                        rounded-md
                        bg-red-600 text-white
                        text-xl font-bold
                        hover:bg-red-700
                        active:bg-red-800
                        transition-colors
                    "
                    aria-label="Đóng thông tin trạm sạc"
                >
                    ×
                </button>
            </div>

            {/* Nội dung */}
            <div className="p-5 space-y-5">

                {/* Tên trạm */}
                <div>
                    <p className="text-sm text-gray-500 mb-1">
                        Tên trạm sạc
                    </p>

                    <h3 className="text-lg font-bold text-gray-900">
                        {station.properties.ten_tram || "Chưa có thông tin"}
                    </h3>
                </div>

                {/* Địa chỉ */}
                <div className="flex gap-3">
                    <div
                        className="
                            flex items-center justify-center
                            w-10 h-10 shrink-0
                            rounded-lg bg-blue-50
                            text-blue-600
                        "
                    >
                        <MapPin size={20} />
                    </div>

                    <div>
                        <p className="text-sm text-gray-500">
                            Địa chỉ
                        </p>

                        <p className="text-sm font-medium text-gray-800">
                            {station.properties.dia_chi || "Chưa có thông tin"}
                        </p>
                    </div>
                </div>

                {/* Thông tin công suất và số cổng */}
                <div className="border-t border-gray-100 pt-4">
                    <div className="mb-3 flex items-center gap-2">
                        <Zap
                            size={18}
                            className="text-blue-600"
                        />
                        <h4 className="text-sm font-bold text-gray-800">
                            Công suất & số cổng sạc
                        </h4>
                    </div>

                    {loadingSpecs ? (
                        <div className="flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-gray-50 py-6 text-sm text-gray-500">
                            <LoaderCircle
                                size={18}
                                className="animate-spin text-blue-600"
                            />
                            <span>Đang tải thông tin công suất...</span>
                        </div>
                    ) : specsError ? (
                        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-center">
                            <p className="text-sm text-red-600">
                                {specsError}
                            </p>

                            <button
                                type="button"
                                onClick={() => void loadDetail()}
                                className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-red-600 shadow-sm transition hover:bg-red-100"
                            >
                                <RotateCcw size={13} />
                                Thử lại
                            </button>
                        </div>
                    ) : pileSpecs.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-gray-300 bg-gray-50 px-4 py-5 text-center">
                            <PlugZap
                                size={24}
                                className="mx-auto text-gray-400"
                            />
                            <p className="mt-1.5 text-sm text-gray-500">
                                Chưa có thông tin công suất cho trạm sạc này.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {/* Tổng quan số loại công suất & tổng số cổng */}
                            <div className="grid grid-cols-2 gap-2.5">
                                <div className="rounded-lg border border-blue-100 bg-blue-50 p-3">
                                    <p className="text-xs text-blue-700">
                                        Loại công suất
                                    </p>
                                    <p className="mt-0.5 text-lg font-bold text-blue-900">
                                        {pileSpecs.length}
                                    </p>
                                </div>

                                <div className="rounded-lg border border-emerald-100 bg-emerald-50 p-3">
                                    <p className="text-xs text-emerald-700">
                                        Tổng số cổng
                                    </p>
                                    <p className="mt-0.5 text-lg font-bold text-emerald-900">
                                        {totalPorts}
                                    </p>
                                </div>
                            </div>

                            {/* Chi tiết từng mức công suất */}
                            <div className="overflow-hidden rounded-lg border border-gray-200">
                                <div className="grid grid-cols-[1fr_auto] bg-gray-50 px-3.5 py-2 text-xs font-semibold text-gray-600">
                                    <span>Công suất</span>
                                    <span>Số cổng</span>
                                </div>

                                <div className="divide-y divide-gray-100">
                                    {pileSpecs.map((spec) => {
                                        const tier = getPowerTier(
                                            spec.cong_suat_kw
                                        );

                                        return (
                                            <div
                                                key={spec.cong_suat_kw}
                                                className="flex items-center justify-between px-3.5 py-2.5"
                                            >
                                                <div className="flex items-center gap-2.5">
                                                    <span
                                                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-bold ${tier.badgeClass}`}
                                                    >
                                                        <Zap size={12} />
                                                        {formatPowerKw(
                                                            spec.cong_suat_kw
                                                        )}
                                                    </span>

                                                    <span className="text-xs text-gray-500">
                                                        {tier.label}
                                                    </span>
                                                </div>

                                                <span className="text-sm font-semibold text-gray-900">
                                                    {spec.so_cong_sac} cổng
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Mã trạm */}
                <div className="border-t border-gray-100 pt-4">
                    <p className="text-sm text-gray-500 mb-1">
                        Mã trạm
                    </p>

                    <p className="text-sm font-medium text-gray-800 break-all">
                        {station.properties.source_key || "Chưa có thông tin"}
                    </p>
                </div>

                {/* Kinh độ */}
                <div className="border-t border-gray-100 pt-4">
                    <p className="text-sm text-gray-500 mb-1">
                        Kinh độ
                    </p>

                    <p className="text-sm font-medium text-gray-800">
                        {station.properties.kinh_do}
                    </p>
                </div>

                {/* Vĩ độ */}
                <div className="border-t border-gray-100 pt-4">
                    <p className="text-sm text-gray-500 mb-1">
                        Vĩ độ
                    </p>

                    <p className="text-sm font-medium text-gray-800">
                        {station.properties.vi_do}
                    </p>
                </div>

                {/* Tọa độ */}
                <div
                    className="
                        rounded-lg bg-gray-50
                        border border-gray-200
                        p-4
                    "
                >
                    <p className="text-sm font-semibold text-gray-700 mb-2">
                        Tọa độ địa lý
                    </p>

                    <p className="text-sm text-gray-600">
                        {station.geometry.coordinates[1]},
                        {" "}
                        {station.geometry.coordinates[0]}
                    </p>
                </div>

            </div>
        </div>
    );
}
