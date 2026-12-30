"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    Zap,
    User,
    Lock,
    Eye,
    EyeOff,
    LoaderCircle,
    ArrowLeft,
    KeyRound,
    CheckCircle2,
    AlertCircle,
} from "lucide-react";

import {
    getAdminToken,
    loginAdmin,
    resetAdminPassword,
    saveAdminSession,
} from "@/src/component/Admin/AdminService";

type AuthMode = "login" | "forgot";

export default function AdminLoginPage() {
    const router = useRouter();

    const [mode, setMode] = useState<AuthMode>("login");

    // Login state
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);

    // Forgot password state
    const [resetUsername, setResetUsername] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showNewPassword, setShowNewPassword] = useState(false);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [successMessage, setSuccessMessage] = useState("");

    useEffect(() => {
        if (getAdminToken()) {
            router.replace("/admin");
        }
    }, [router]);

    const switchMode = (nextMode: AuthMode) => {
        setMode(nextMode);
        setError("");
        setSuccessMessage("");
        if (nextMode === "forgot" && username.trim()) {
            setResetUsername(username.trim());
        }
    };

    const handleLogin = async (event: React.FormEvent) => {
        event.preventDefault();
        setError("");
        setSuccessMessage("");

        if (!username.trim() || !password) {
            setError("Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.");
            return;
        }

        setLoading(true);
        try {
            const response = await loginAdmin(username.trim(), password);
            saveAdminSession(response.accessToken, response.user.username);
            router.replace("/admin");
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Đăng nhập thất bại. Vui lòng thử lại."
            );
        } finally {
            setLoading(false);
        }
    };

    const handleResetPassword = async (event: React.FormEvent) => {
        event.preventDefault();
        setError("");
        setSuccessMessage("");

        if (!resetUsername.trim()) {
            setError("Vui lòng nhập tên đăng nhập.");
            return;
        }

        if (newPassword.length < 6) {
            setError("Mật khẩu mới phải có ít nhất 6 ký tự.");
            return;
        }

        if (newPassword !== confirmPassword) {
            setError("Mật khẩu xác nhận không khớp.");
            return;
        }

        setLoading(true);
        try {
            const result = await resetAdminPassword(
                resetUsername.trim(),
                newPassword,
                confirmPassword
            );
            setSuccessMessage(result.message);
            setUsername(resetUsername.trim());
            setPassword("");
            setNewPassword("");
            setConfirmPassword("");
            setMode("login");
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Không thể đổi mật khẩu. Vui lòng thử lại."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
            <div className="w-full max-w-md space-y-6">
                {/* Logo & tiêu đề */}
                <div className="text-center">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg">
                        <Zap size={28} strokeWidth={2.4} />
                    </div>

                    <h1 className="mt-4 text-2xl font-bold text-gray-900">
                        {mode === "login"
                            ? "Đăng nhập quản trị"
                            : "Đổi mật khẩu mới"}
                    </h1>

                    <p className="mt-1 text-sm text-gray-500">
                        {mode === "login"
                            ? "Quản lý dữ liệu trạm sạc EVCS"
                            : "Nhập tên tài khoản để đặt lại mật khẩu mới"}
                    </p>
                </div>

                {/* Card biểu mẫu */}
                <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xl">
                    {error && (
                        <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700">
                            <AlertCircle
                                size={18}
                                className="mt-0.5 shrink-0"
                            />
                            <span>{error}</span>
                        </div>
                    )}

                    {successMessage && (
                        <div className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-700">
                            <CheckCircle2
                                size={18}
                                className="mt-0.5 shrink-0"
                            />
                            <span>{successMessage}</span>
                        </div>
                    )}

                    {mode === "login" ? (
                        <form onSubmit={handleLogin} className="space-y-4">
                            <div>
                                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                                    Tên đăng nhập
                                </label>
                                <div className="flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100">
                                    <User
                                        size={18}
                                        className="shrink-0 text-gray-400"
                                    />
                                    <input
                                        type="text"
                                        autoComplete="username"
                                        value={username}
                                        onChange={(e) =>
                                            setUsername(e.target.value)
                                        }
                                        placeholder="Nhập tên đăng nhập"
                                        className="w-full bg-transparent text-sm text-gray-900 outline-none placeholder:text-gray-400"
                                    />
                                </div>
                            </div>

                            <div>
                                <div className="mb-1.5 flex items-center justify-between">
                                    <label className="text-sm font-medium text-gray-700">
                                        Mật khẩu
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() => switchMode("forgot")}
                                        className="text-xs font-semibold text-blue-600 transition hover:text-blue-700 hover:underline"
                                    >
                                        Quên mật khẩu?
                                    </button>
                                </div>
                                <div className="flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100">
                                    <Lock
                                        size={18}
                                        className="shrink-0 text-gray-400"
                                    />
                                    <input
                                        type={showPassword ? "text" : "password"}
                                        autoComplete="current-password"
                                        value={password}
                                        onChange={(e) =>
                                            setPassword(e.target.value)
                                        }
                                        placeholder="Nhập mật khẩu"
                                        className="w-full bg-transparent text-sm text-gray-900 outline-none placeholder:text-gray-400"
                                    />
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setShowPassword((prev) => !prev)
                                        }
                                        aria-label={
                                            showPassword
                                                ? "Ẩn mật khẩu"
                                                : "Hiện mật khẩu"
                                        }
                                        className="text-gray-400 hover:text-gray-600"
                                    >
                                        {showPassword ? (
                                            <EyeOff size={18} />
                                        ) : (
                                            <Eye size={18} />
                                        )}
                                    </button>
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {loading ? (
                                    <>
                                        <LoaderCircle
                                            size={18}
                                            className="animate-spin"
                                        />
                                        Đang đăng nhập...
                                    </>
                                ) : (
                                    "Đăng nhập"
                                )}
                            </button>
                        </form>
                    ) : (
                        <form
                            onSubmit={handleResetPassword}
                            className="space-y-4"
                        >
                            <div>
                                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                                    Tên đăng nhập
                                </label>
                                <div className="flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100">
                                    <User
                                        size={18}
                                        className="shrink-0 text-gray-400"
                                    />
                                    <input
                                        type="text"
                                        value={resetUsername}
                                        onChange={(e) =>
                                            setResetUsername(e.target.value)
                                        }
                                        placeholder="Nhập tên tài khoản"
                                        className="w-full bg-transparent text-sm text-gray-900 outline-none placeholder:text-gray-400"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                                    Mật khẩu mới
                                </label>
                                <div className="flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100">
                                    <KeyRound
                                        size={18}
                                        className="shrink-0 text-gray-400"
                                    />
                                    <input
                                        type={
                                            showNewPassword
                                                ? "text"
                                                : "password"
                                        }
                                        value={newPassword}
                                        onChange={(e) =>
                                            setNewPassword(e.target.value)
                                        }
                                        placeholder="Tối thiểu 6 ký tự"
                                        className="w-full bg-transparent text-sm text-gray-900 outline-none placeholder:text-gray-400"
                                    />
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setShowNewPassword((prev) => !prev)
                                        }
                                        aria-label={
                                            showNewPassword
                                                ? "Ẩn mật khẩu"
                                                : "Hiện mật khẩu"
                                        }
                                        className="text-gray-400 hover:text-gray-600"
                                    >
                                        {showNewPassword ? (
                                            <EyeOff size={18} />
                                        ) : (
                                            <Eye size={18} />
                                        )}
                                    </button>
                                </div>
                            </div>

                            <div>
                                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                                    Xác nhận mật khẩu mới
                                </label>
                                <div className="flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100">
                                    <Lock
                                        size={18}
                                        className="shrink-0 text-gray-400"
                                    />
                                    <input
                                        type={
                                            showNewPassword
                                                ? "text"
                                                : "password"
                                        }
                                        value={confirmPassword}
                                        onChange={(e) =>
                                            setConfirmPassword(e.target.value)
                                        }
                                        placeholder="Nhập lại mật khẩu mới"
                                        className="w-full bg-transparent text-sm text-gray-900 outline-none placeholder:text-gray-400"
                                    />
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {loading ? (
                                    <>
                                        <LoaderCircle
                                            size={18}
                                            className="animate-spin"
                                        />
                                        Đang cập nhật mật khẩu...
                                    </>
                                ) : (
                                    "Đổi mật khẩu"
                                )}
                            </button>

                            <button
                                type="button"
                                onClick={() => switchMode("login")}
                                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
                            >
                                <ArrowLeft size={16} />
                                Quay lại đăng nhập
                            </button>
                        </form>
                    )}
                </div>

                {/* Liên kết quay lại bản đồ */}
                <div className="text-center">
                    <Link
                        href="/"
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 transition hover:text-blue-600"
                    >
                        <ArrowLeft size={16} />
                        Quay lại bản đồ trạm sạc
                    </Link>
                </div>
            </div>
        </main>
    );
}
