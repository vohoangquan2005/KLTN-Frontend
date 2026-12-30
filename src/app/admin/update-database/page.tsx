"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    ArrowLeft,
    UploadCloud,
    FileText,
    LoaderCircle,
    CheckCircle2,
    AlertCircle,
    ShieldCheck,
    X,
    Database,
} from "lucide-react";

import type { DatabaseUpdateResult } from "@/src/types/admin";
import {
    getAdminToken,
    UnauthorizedError,
    uploadKmlAndUpdateDatabase,
} from "@/src/component/Admin/AdminService";

function formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDateTime(value: string | number): string {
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

export default function UpdateDatabasePage() {
    const router = useRouter();
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [showConfirmModal, setShowConfirmModal] = useState(false);
    const [isDragging, setIsDragging] = useState(false);

    const [processing, setProcessing] = useState(false);
    const [result, setResult] = useState<DatabaseUpdateResult | null>(null);
    const [error, setError] = useState("");
    const [cancelledMessage, setCancelledMessage] = useState("");

    useEffect(() => {
        if (!getAdminToken()) {
            router.replace("/admin/login");
        }
    }, [router]);

    const handlePickedFile = (file: File | undefined) => {
        if (!file) return;

        setError("");
        setResult(null);
        setCancelledMessage("");

        if (!file.name.toLowerCase().endsWith(".kml")) {
            setSelectedFile(null);
            setShowConfirmModal(false);
            setError("Vui lòng chỉ chọn file có định dạng .kml.");
            if (fileInputRef.current) {
                fileInputRef.current.value = "";
            }
            return;
        }

        if (file.size === 0) {
            setSelectedFile(null);
            setShowConfirmModal(false);
            setError("File KML được chọn đang rỗng.");
            if (fileInputRef.current) {
                fileInputRef.current.value = "";
            }
            return;
        }

        setSelectedFile(file);
        setShowConfirmModal(true);
    };

    const handleCancelUpdate = () => {
        setShowConfirmModal(false);
        setSelectedFile(null);
        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
        setCancelledMessage(
            "Đã hủy thao tác. Cơ sở dữ liệu không có bất kỳ thay đổi nào."
        );
    };

    const handleConfirmUpdate = async () => {
        if (!selectedFile) return;

        setShowConfirmModal(false);
        setProcessing(true);
        setError("");
        setResult(null);
        setCancelledMessage("");

        try {
            const response = await uploadKmlAndUpdateDatabase(selectedFile);
            setResult(response);
        } catch (err) {
            if (err instanceof UnauthorizedError) {
                router.replace("/admin/login");
                return;
            }
            setError(
                err instanceof Error
                    ? err.message
                    : "Cập nhật cơ sở dữ liệu thất bại."
            );
        } finally {
            setProcessing(false);
            if (fileInputRef.current) {
                fileInputRef.current.value = "";
            }
        }
    };

    const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        setIsDragging(false);
        if (processing) return;
        const droppedFile = event.dataTransfer.files?.[0];
        handlePickedFile(droppedFile);
    };

    return (
        <main className="min-h-screen bg-slate-50 px-5 py-8">
            <div className="mx-auto max-w-3xl space-y-6">
                {/* Thanh điều hướng quay lại */}
                <div className="flex items-center justify-between">
                    <Link
                        href="/admin"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3.5 py-2 text-sm font-medium text-gray-700 shadow-sm transition hover:bg-gray-50"
                    >
                        <ArrowLeft size={16} />
                        Quay lại Dashboard
                    </Link>
                </div>

                {/* Tiêu đề trang */}
                <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                    <div className="flex items-start gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                            <Database size={22} />
                        </div>
                        <div>
                            <h1 className="text-xl font-bold text-gray-900">
                                Cập nhật cơ sở dữ liệu từ file KML
                            </h1>
                            <p className="mt-1 text-sm text-gray-500">
                                Tải lên file <code className="rounded bg-gray-100 px-1.5 py-0.5 text-xs font-semibold">.kml</code> chứa dữ liệu trạm sạc. Hệ thống sẽ kiểm tra file, chạy chương trình Python{" "}
                                <code className="rounded bg-gray-100 px-1.5 py-0.5 text-xs font-semibold">
                                    kml_to_excel.py
                                </code>{" "}
                                và cập nhật PostgreSQL trong transaction an toàn.
                            </p>
                        </div>
                    </div>

                    {/* Vùng chọn / kéo thả file KML */}
                    {!processing && (
                        <div
                            onDragOver={(e) => {
                                e.preventDefault();
                                setIsDragging(true);
                            }}
                            onDragLeave={() => setIsDragging(false)}
                            onDrop={handleDrop}
                            onClick={() => fileInputRef.current?.click()}
                            className={`mt-6 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-12 text-center transition ${
                                isDragging
                                    ? "border-blue-500 bg-blue-50"
                                    : "border-gray-300 bg-slate-50 hover:border-blue-400 hover:bg-blue-50/40"
                            }`}
                        >
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept=".kml"
                                className="hidden"
                                onChange={(e) =>
                                    handlePickedFile(e.target.files?.[0])
                                }
                            />

                            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-blue-600 shadow-sm ring-1 ring-gray-200">
                                <UploadCloud size={28} />
                            </div>

                            <p className="mt-4 text-sm font-semibold text-gray-800">
                                Nhấn để chọn file .kml hoặc kéo thả vào đây
                            </p>
                            <p className="mt-1 text-xs text-gray-500">
                                Chỉ chấp nhận file định dạng .kml (tối đa 25 MB)
                            </p>
                        </div>
                    )}

                    {/* Thông tin file đã chọn */}
                    {selectedFile && !processing && !result && (
                        <div className="mt-5 flex items-center gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3">
                            <FileText
                                size={22}
                                className="shrink-0 text-blue-600"
                            />
                            <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-semibold text-blue-900">
                                    {selectedFile.name}
                                </p>
                                <p className="text-xs text-blue-700">
                                    Dung lượng: {formatFileSize(selectedFile.size)} •
                                    Chỉnh sửa lần cuối:{" "}
                                    {formatDateTime(selectedFile.lastModified)}
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Thông báo đã hủy */}
                    {cancelledMessage && (
                        <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                            <AlertCircle size={18} className="mt-0.5 shrink-0" />
                            <span>{cancelledMessage}</span>
                        </div>
                    )}

                    {/* Trạng thái đang xử lý */}
                    {processing && (
                        <div className="mt-6 space-y-4 rounded-2xl border border-blue-200 bg-blue-50 p-6 text-center">
                            <LoaderCircle
                                size={36}
                                className="mx-auto animate-spin text-blue-600"
                            />
                            <div>
                                <h2 className="text-base font-bold text-blue-900">
                                    Đang cập nhật cơ sở dữ liệu...
                                </h2>
                                <p className="mt-1 text-sm text-blue-700">
                                    Hệ thống đang kiểm tra file KML, thực thi{" "}
                                    <code>kml_to_excel.py</code> và cập nhật vào
                                    PostgreSQL. Vui lòng không đóng trang này.
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Thông báo thành công */}
                    {result && (
                        <div className="mt-6 space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
                            <div className="flex items-start gap-3">
                                <CheckCircle2
                                    size={24}
                                    className="mt-0.5 shrink-0 text-emerald-600"
                                />
                                <div>
                                    <h2 className="text-base font-bold text-emerald-900">
                                        {result.message}
                                    </h2>
                                    <p className="mt-0.5 text-xs text-emerald-700">
                                        File: <strong>{result.fileName}</strong> •
                                        Hoàn tất lúc:{" "}
                                        <strong>
                                            {formatDateTime(result.completedAt)}
                                        </strong>
                                    </p>
                                    {result.excelFileName && (
                                        <p className="mt-1 text-xs text-emerald-700">
                                            File Excel đã lưu:{" "}
                                            <strong>{result.excelFileName}</strong>
                                            {result.excelPath && (
                                                <span className="ml-1 text-emerald-600">
                                                    ({result.excelPath})
                                                </span>
                                            )}
                                        </p>
                                    )}
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                                <div className="rounded-xl bg-white p-3 text-center shadow-sm">
                                    <p className="text-xs text-gray-500">
                                        Tổng Placemark
                                    </p>
                                    <p className="mt-1 text-lg font-bold text-gray-900">
                                        {result.totalPlacemarks.toLocaleString("vi-VN")}
                                    </p>
                                </div>
                                <div className="rounded-xl bg-white p-3 text-center shadow-sm">
                                    <p className="text-xs text-gray-500">
                                        Thêm mới
                                    </p>
                                    <p className="mt-1 text-lg font-bold text-emerald-600">
                                        +{result.insertedStations.toLocaleString("vi-VN")}
                                    </p>
                                </div>
                                <div className="rounded-xl bg-white p-3 text-center shadow-sm">
                                    <p className="text-xs text-gray-500">
                                        Cập nhật
                                    </p>
                                    <p className="mt-1 text-lg font-bold text-blue-600">
                                        {result.updatedStations.toLocaleString("vi-VN")}
                                    </p>
                                </div>
                                <div className="rounded-xl bg-white p-3 text-center shadow-sm">
                                    <p className="text-xs text-gray-500">
                                        Thông số trụ
                                    </p>
                                    <p className="mt-1 text-lg font-bold text-amber-600">
                                        {result.totalSpecs.toLocaleString("vi-VN")}
                                    </p>
                                </div>
                            </div>

                            {result.skippedRows > 0 && (
                                <p className="text-xs text-emerald-800">
                                    Lưu ý: đã bỏ qua {result.skippedRows} dòng thiếu
                                    tên trạm hoặc tọa độ không hợp lệ.
                                </p>
                            )}

                            <div className="flex justify-end">
                                <Link
                                    href="/admin"
                                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
                                >
                                    <ArrowLeft size={16} />
                                    Quay lại Dashboard để xem thống kê mới
                                </Link>
                            </div>
                        </div>
                    )}

                    {/* Thông báo lỗi */}
                    {error && (
                        <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-700">
                            <AlertCircle size={18} className="mt-0.5 shrink-0" />
                            <div>
                                <p className="font-semibold">
                                    Cập nhật không thành công
                                </p>
                                <p className="mt-0.5">{error}</p>
                                <p className="mt-1 text-xs text-red-600">
                                    Hệ thống đã rollback transaction (nếu đang import)
                                    và không ghi nhận thời gian cập nhật thành công.
                                </p>
                            </div>
                        </div>
                    )}
                </div>

                {/* Lưu ý an toàn */}
                <div className="flex items-start gap-3 rounded-2xl border border-gray-200 bg-white px-5 py-4 text-xs text-gray-600 shadow-sm">
                    <ShieldCheck
                        size={18}
                        className="mt-0.5 shrink-0 text-emerald-600"
                    />
                    <p className="leading-relaxed">
                        Quá trình cập nhật luôn chạy trong{" "}
                        <strong>PostgreSQL transaction</strong>: nếu xảy ra bất kỳ lỗi
                        nào khi đọc file KML, chạy Python hoặc ghi dữ liệu, toàn bộ thay
                        đổi sẽ được tự động <strong>rollback</strong> để đảm bảo an toàn
                        dữ liệu.
                    </p>
                </div>
            </div>

            {/* Hộp thoại xác nhận cập nhật database */}
            {showConfirmModal && selectedFile && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]">
                    <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-2.5">
                                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                                    <UploadCloud size={20} />
                                </div>
                                <h2 className="text-lg font-bold text-gray-900">
                                    Xác nhận cập nhật database
                                </h2>
                            </div>

                            <button
                                type="button"
                                onClick={handleCancelUpdate}
                                aria-label="Đóng hộp thoại"
                                className="rounded-lg p-1 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <p className="mt-4 text-sm text-gray-600">
                            Bạn có đồng ý thực hiện cập nhật cơ sở dữ liệu trạm sạc từ
                            file sau không?
                        </p>

                        <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                            Lưu ý: Dữ liệu cũ trong 2 bảng{" "}
                            <strong>charging_stations</strong> và{" "}
                            <strong>charging_pile_specs</strong> sẽ bị xóa và thay thế
                            bằng dữ liệu mới từ file KML (tự động rollback nếu có lỗi).
                        </p>

                        <div className="mt-3 flex items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 p-3">
                            <FileText
                                size={22}
                                className="shrink-0 text-blue-600"
                            />
                            <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-gray-900">
                                    {selectedFile.name}
                                </p>
                                <p className="text-xs text-gray-500">
                                    Dung lượng: {formatFileSize(selectedFile.size)}
                                </p>
                            </div>
                        </div>

                        <div className="mt-6 flex items-center justify-end gap-2.5">
                            <button
                                type="button"
                                onClick={handleCancelUpdate}
                                className="rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
                            >
                                Hủy
                            </button>

                            <button
                                type="button"
                                onClick={() => void handleConfirmUpdate()}
                                className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
                            >
                                Đồng ý
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </main>
    );
}
