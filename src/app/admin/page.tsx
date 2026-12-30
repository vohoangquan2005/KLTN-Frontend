"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    Zap,
    Database,
    Clock,
    PlugZap,
    UploadCloud,
    RefreshCw,
    LogOut,
    Map,
    LoaderCircle,
    CheckCircle2,
    XCircle,
    AlertCircle,
} from "lucide-react";

import type { DashboardStats } from "@/src/types/admin";
import {
    clearAdminSession,
    fetchDashboardStats,
    getAdminToken,
    getAdminUsername,
    UnauthorizedError,
} from "@/src/component/Admin/AdminService";

function formatDateTime(value: string | null | undefined): string {
    if (!value) return "Chưa có lần cập nhật nào";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Không xác định";
    return date.toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
    });
}

export default function AdminDashboardPage() {
    const router = useRouter();

    const [username, setUsername] = useState("admin");
    const [stats, setStats] = useState<DashboardStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const loadStats = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const data = await fetchDashboardStats();
            setStats(data);
        } catch (err) {
            if (err instanceof UnauthorizedError) {
                router.replace("/admin/login");
                return;
            }
            setError(
                err instanceof Error
                    ? err.message
                    : "Không thể tải thông tin dashboard."
            );
        } finally {
            setLoading(false);
        }
    }, [router]);

    useEffect(() => {
        const token = getAdminToken();
        if (!token) {
            router.replace("/admin/login");
            return;
        }
        setUsername(getAdminUsername() || "admin");
        void loadStats();
    }, [router, loadStats]);

    const handleLogout = () => {
        clearAdminSession();
        router.replace("/admin/login");
    };

    return (
        <main className="min-h-screen bg-slate-50">
            {/* Header */}
            <header className="sticky top-0 z-20 border-b border-gray-200 bg-white shadow-sm">
                <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
                            <Zap size={20} strokeWidth={2.5} />
                        </div>
                        <div>
                            <h1 className="text-lg font-bold text-gray-900">
                                EVCS Admin Dashboard
                            </h1>
                            <p className="text-xs text-gray-500">
                                Xin chào,{" "}
                                <span className="font-semibold text-gray-700">
                                    {username}
                                </span>
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <Link
                            href="/"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
                        >
                            <Map size={16} />
                            Xem bản đồ
                        </Link>

                        <button
                            type="button"
                            onClick={handleLogout}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50"
                        >
                            <LogOut size={16} />
                            Đăng xuất
                        </button>
                    </div>
                </div>
            </header>

            <div className="mx-auto max-w-6xl space-y-6 px-5 py-8">
                {/* Thanh hành động */}
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h2 className="text-2xl font-bold text-gray-900">
                            Tổng quan hệ thống
                        </h2>
                        <p className="mt-1 text-sm text-gray-500">
                            Theo dõi dữ liệu trạm sạc trong PostgreSQL và cập nhật dữ liệu mới từ file KML.
                        </p>
                    </div>

                    <div className="flex items-center gap-2.5">
                        <button
                            type="button"
                            onClick={() => void loadStats()}
                            disabled={loading}
                            className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50 disabled:opacity-60"
                        >
                            <RefreshCw
                                size={16}
                                className={loading ? "animate-spin" : ""}
                            />
                            Làm mới
                        </button>

                        <Link
                            href="/admin/update-database"
                            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
                        >
                            <UploadCloud size={18} />
                            Cập nhật database
                        </Link>
                    </div>
                </div>

                {/* Lỗi tải dữ liệu */}
                {error && (
                    <div className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                        <AlertCircle size={18} className="shrink-0" />
                        <span>{error}</span>
                    </div>
                )}

                {/* Thẻ thống kê tổng quan */}
                {loading && !stats ? (
                    <div className="flex items-center justify-center gap-2 rounded-2xl border border-gray-200 bg-white py-16 text-sm text-gray-500">
                        <LoaderCircle
                            size={20}
                            className="animate-spin text-blue-600"
                        />
                        <span>Đang tải dữ liệu tổng quan...</span>
                    </div>
                ) : (
                    <>
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                            {/* Số trạm sạc */}
                            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                                <div className="flex items-center justify-between">
                                    <span className="text-sm font-medium text-gray-500">
                                        Số trạm sạc hiện có
                                    </span>
                                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                                        <Database size={20} />
                                    </div>
                                </div>
                                <p className="mt-3 text-3xl font-bold text-gray-900">
                                    {(stats?.totalStations ?? 0).toLocaleString("vi-VN")}
                                </p>
                                <p className="mt-1 text-xs text-gray-500">
                                    Trạm sạc hợp lệ trong bảng charging_stations
                                </p>
                            </div>

                            {/* Thời gian cập nhật lần cuối */}
                            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                                <div className="flex items-center justify-between">
                                    <span className="text-sm font-medium text-gray-500">
                                        Thời gian cập nhật gần nhất
                                    </span>
                                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                                        <Clock size={20} />
                                    </div>
                                </div>
                                <p className="mt-3 text-xl font-bold text-gray-900">
                                    {formatDateTime(
                                        stats?.lastUpdate?.completed_at
                                    )}
                                </p>
                                <p className="mt-1 truncate text-xs text-gray-500">
                                    {stats?.lastUpdate
                                        ? `File: ${stats.lastUpdate.file_name}`
                                        : "Chưa ghi nhận lần cập nhật thành công"}
                                </p>
                            </div>

                            {/* Tổng số cổng sạc */}
                            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                                <div className="flex items-center justify-between">
                                    <span className="text-sm font-medium text-gray-500">
                                        Tổng số cổng sạc
                                    </span>
                                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                                        <PlugZap size={20} />
                                    </div>
                                </div>
                                <p className="mt-3 text-3xl font-bold text-gray-900">
                                    {(stats?.totalPorts ?? 0).toLocaleString("vi-VN")}
                                </p>
                                <p className="mt-1 text-xs text-gray-500">
                                    {(stats?.totalSpecs ?? 0).toLocaleString("vi-VN")}{" "}
                                    bản ghi thông số trụ sạc
                                </p>
                            </div>
                        </div>

                        {/* Lịch sử cập nhật gần đây */}
                        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
                            <div className="border-b border-gray-200 px-6 py-4">
                                <h3 className="text-base font-bold text-gray-900">
                                    Lịch sử cập nhật database gần đây
                                </h3>
                            </div>

                            {!stats || stats.recentLogs.length === 0 ? (
                                <div className="px-6 py-12 text-center text-sm text-gray-500">
                                    Chưa có lịch sử cập nhật nào. Nhấn{" "}
                                    <span className="font-semibold text-blue-600">
                                        Cập nhật database
                                    </span>{" "}
                                    để tải lên file .kml đầu tiên.
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-sm">
                                        <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
                                            <tr>
                                                <th className="px-6 py-3">
                                                    File KML
                                                </th>
                                                <th className="px-6 py-3">
                                                    Trạng thái
                                                </th>
                                                <th className="px-6 py-3">
                                                    Thêm mới / Cập nhật
                                                </th>
                                                <th className="px-6 py-3">
                                                    Người thực hiện
                                                </th>
                                                <th className="px-6 py-3">
                                                    Thời gian
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {stats.recentLogs.map((log) => (
                                                <tr
                                                    key={log.id}
                                                    className="hover:bg-gray-50/60"
                                                >
                                                    <td className="px-6 py-3.5 font-medium text-gray-900">
                                                        {log.file_name}
                                                        {log.status === "failed" &&
                                                            log.error_message && (
                                                                <p className="mt-0.5 max-w-md truncate text-xs font-normal text-red-600">
                                                                    {log.error_message}
                                                                </p>
                                                            )}
                                                    </td>
                                                    <td className="px-6 py-3.5">
                                                        {log.status ===
                                                        "success" ? (
                                                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                                                                <CheckCircle2
                                                                    size={13}
                                                                />
                                                                Thành công
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">
                                                                <XCircle
                                                                    size={13}
                                                                />
                                                                Thất bại
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="px-6 py-3.5 text-gray-600">
                                                        {log.status === "success"
                                                            ? `+${log.inserted_stations} mới / ${log.updated_stations} cập nhật`
                                                            : "—"}
                                                    </td>
                                                    <td className="px-6 py-3.5 text-gray-600">
                                                        {log.updated_by || "—"}
                                                    </td>
                                                    <td className="px-6 py-3.5 text-gray-600">
                                                        {formatDateTime(
                                                            log.completed_at
                                                        )}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </>
                )}
            </div>
        </main>
    );
}
