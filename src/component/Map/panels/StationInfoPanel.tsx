// Hiển thị thông tin chi tiết trạm sạc
"use client";

import type { StationFeature } from "@/src/types/station";

interface StationInfoPanelProps {
    station: StationFeature;
    onClose: () => void;
}

export default function StationInfoPanel({
    station,
    onClose,
}: StationInfoPanelProps) {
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
                        <span className="text-lg">📍</span>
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
