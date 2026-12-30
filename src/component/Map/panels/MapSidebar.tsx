"use client";

import Link from "next/link";
import {
    MapPin,
    Search,
    Zap,
    LocateFixed,
    Route,
    Mic,
    PanelLeftClose,
    Shield,
} from "lucide-react";

export type SidebarTab =
    | "area"
    | "station"
    | "power"
    | "nearby"
    | "route"
    | "voice";

interface SidebarNavItem {
    id: SidebarTab;
    label: string;
    title: string;
    icon: typeof MapPin;
}

const SIDEBAR_ITEMS: SidebarNavItem[] = [
    {
        id: "area",
        label: "Khu vực",
        title: "Hiển thị trạm sạc theo khu vực",
        icon: MapPin,
    },
    {
        id: "station",
        label: "Tìm trạm",
        title: "Tìm kiếm trạm sạc theo tên hoặc địa chỉ",
        icon: Search,
    },
    {
        id: "power",
        label: "Công suất",
        title: "Lọc trạm sạc theo công suất",
        icon: Zap,
    },
    {
        id: "nearby",
        label: "Gần tôi",
        title: "Tìm trạm sạc gần vị trí hiện tại",
        icon: LocateFixed,
    },
    {
        id: "route",
        label: "Tuyến đường",
        title: "Lập kế hoạch tuyến đường",
        icon: Route,
    },
    {
        id: "voice",
        label: "Giọng nói",
        title: "Điều khiển bản đồ bằng giọng nói",
        icon: Mic,
    },
];

interface MapSidebarProps {
    activeTab: SidebarTab | null;
    onSelectTab: (tab: SidebarTab) => void;
    onClosePanel: () => void;
    activeFilters: Partial<Record<SidebarTab, boolean>>;
    renderPanel: (tab: SidebarTab) => React.ReactNode;
}

export default function MapSidebar({
    activeTab,
    onSelectTab,
    onClosePanel,
    activeFilters,
    renderPanel,
}: MapSidebarProps) {
    const activeItem = SIDEBAR_ITEMS.find(
        (item) => item.id === activeTab
    );

    const ActiveIcon = activeItem?.icon;

    return (
        <aside className="relative z-30 flex h-full shrink-0 bg-white">
            {/* Thanh điều hướng icon bên trái */}
            <nav
                aria-label="Menu chức năng"
                className="flex h-full w-[76px] shrink-0 flex-col items-center border-r border-gray-200 bg-white py-3 shadow-sm"
            >
                {/* Logo */}
                <div className="mb-4 flex flex-col items-center gap-1">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-md">
                        <Zap size={20} strokeWidth={2.5} />
                    </div>
                    <span className="text-[10px] font-bold tracking-wider text-blue-700">
                        EVCS
                    </span>
                </div>

                {/* Danh sách nút chức năng */}
                <div className="flex w-full flex-1 flex-col items-center gap-1 px-1.5">
                    {SIDEBAR_ITEMS.map((item) => {
                        const Icon = item.icon;
                        const isActive = activeTab === item.id;
                        const hasActiveFilter = Boolean(
                            activeFilters[item.id]
                        );

                        return (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => onSelectTab(item.id)}
                                title={item.title}
                                aria-label={item.title}
                                aria-current={
                                    isActive ? "page" : undefined
                                }
                                className={`relative flex w-full flex-col items-center gap-1 rounded-xl px-1 py-2.5 text-center transition ${
                                    isActive
                                        ? "bg-blue-50 text-blue-600"
                                        : "text-gray-500 hover:bg-gray-100 hover:text-gray-800"
                                }`}
                            >
                                {/* Vạch đánh dấu tab đang mở */}
                                {isActive && (
                                    <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-blue-600" />
                                )}

                                <span className="relative flex items-center justify-center">
                                    <Icon
                                        size={20}
                                        strokeWidth={isActive ? 2.4 : 2}
                                    />

                                    {/* Chấm nhỏ báo chức năng đang có bộ lọc hoạt động */}
                                    {hasActiveFilter && (
                                        <span className="absolute -right-1.5 -top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-blue-600" />
                                    )}
                                </span>

                                <span
                                    className={`text-[10px] leading-tight ${
                                        isActive
                                            ? "font-bold text-blue-700"
                                            : "font-medium"
                                    }`}
                                >
                                    {item.label}
                                </span>
                            </button>
                        );
                    })}
                </div>

                {/* Nút truy cập trang quản trị */}
                <div className="mt-auto w-full px-1.5 pt-2 border-t border-gray-100">
                    <Link
                        href="/admin/login"
                        title="Trang quản trị & cập nhật database"
                        aria-label="Trang quản trị"
                        className="flex w-full flex-col items-center gap-1 rounded-xl px-1 py-2.5 text-center text-gray-500 transition hover:bg-gray-100 hover:text-blue-600"
                    >
                        <Shield size={19} strokeWidth={2} />
                        <span className="text-[10px] font-medium leading-tight">
                            Quản trị
                        </span>
                    </Link>
                </div>
            </nav>

            {/* Bảng nội dung chức năng */}
            <div
                className={`flex h-full flex-col overflow-hidden border-r border-gray-200 bg-white shadow-xl transition-[width] duration-200 ${
                    activeTab
                        ? "w-[360px] max-w-[calc(100vw-76px)]"
                        : "w-0 border-r-0"
                }`}
            >
                {activeItem && ActiveIcon && (
                    <div className="flex shrink-0 items-center justify-between border-b border-gray-200 px-4 py-3.5">
                        <div className="flex min-w-0 items-center gap-2.5">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                                <ActiveIcon size={18} strokeWidth={2.2} />
                            </div>
                            <h2 className="truncate text-sm font-bold text-gray-800">
                                {activeItem.title}
                            </h2>
                        </div>

                        <button
                            type="button"
                            onClick={onClosePanel}
                            title="Thu gọn bảng điều khiển"
                            aria-label="Thu gọn bảng điều khiển"
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
                        >
                            <PanelLeftClose size={18} />
                        </button>
                    </div>
                )}

                {/* Giữ tất cả các panel mounted để không mất trạng thái lọc/tuyến đường khi chuyển tab */}
                <div className="flex-1 overflow-y-auto p-4">
                    {SIDEBAR_ITEMS.map((item) => (
                        <div
                            key={item.id}
                            className={
                                activeTab === item.id ? "block" : "hidden"
                            }
                        >
                            {renderPanel(item.id)}
                        </div>
                    ))}
                </div>
            </div>
        </aside>
    );
}

