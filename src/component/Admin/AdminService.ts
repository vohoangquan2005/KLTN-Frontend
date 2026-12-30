import type {
    DashboardStats,
    DatabaseUpdateResult,
    LoginResponse,
} from "@/src/types/admin";

const BACKEND_API_URL =
    process.env.NEXT_PUBLIC_BACKEND_API_URL ||
    "http://localhost:3001";

const TOKEN_STORAGE_KEY = "evcs_admin_token";
const USER_STORAGE_KEY = "evcs_admin_user";

export function getAdminToken(): string | null {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function getAdminUsername(): string | null {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(USER_STORAGE_KEY);
}

export function saveAdminSession(accessToken: string, username: string) {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(TOKEN_STORAGE_KEY, accessToken);
    window.localStorage.setItem(USER_STORAGE_KEY, username);
}

export function clearAdminSession() {
    if (typeof window === "undefined") return;
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    window.localStorage.removeItem(USER_STORAGE_KEY);
}

async function parseErrorMessage(
    response: Response,
    fallback: string
): Promise<string> {
    try {
        const data = (await response.json()) as {
            message?: string | string[];
        };
        if (Array.isArray(data.message)) {
            return data.message.join(", ");
        }
        if (typeof data.message === "string" && data.message.trim()) {
            return data.message;
        }
    } catch {
        // Bỏ qua lỗi đọc JSON
    }
    return fallback;
}

export async function loginAdmin(
    username: string,
    password: string
): Promise<LoginResponse> {
    const response = await fetch(`${BACKEND_API_URL}/admin/login`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({ username, password }),
    });

    if (!response.ok) {
        throw new Error(
            await parseErrorMessage(
                response,
                "Tên đăng nhập hoặc mật khẩu không chính xác."
            )
        );
    }

    return response.json() as Promise<LoginResponse>;
}

export async function resetAdminPassword(
    username: string,
    newPassword: string,
    confirmPassword: string
): Promise<{ message: string }> {
    const response = await fetch(`${BACKEND_API_URL}/admin/forgot-password`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({ username, newPassword, confirmPassword }),
    });

    if (!response.ok) {
        throw new Error(
            await parseErrorMessage(
                response,
                "Không thể đổi mật khẩu. Vui lòng kiểm tra lại thông tin."
            )
        );
    }

    return response.json() as Promise<{ message: string }>;
}

export class UnauthorizedError extends Error {
    constructor(message = "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.") {
        super(message);
        this.name = "UnauthorizedError";
    }
}

export async function fetchDashboardStats(): Promise<DashboardStats> {
    const token = getAdminToken();
    if (!token) {
        throw new UnauthorizedError();
    }

    const response = await fetch(`${BACKEND_API_URL}/admin/dashboard`, {
        method: "GET",
        headers: {
            Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
    });

    if (response.status === 401) {
        clearAdminSession();
        throw new UnauthorizedError();
    }

    if (!response.ok) {
        throw new Error(
            await parseErrorMessage(
                response,
                "Không thể tải dữ liệu tổng quan dashboard."
            )
        );
    }

    return response.json() as Promise<DashboardStats>;
}

export async function uploadKmlAndUpdateDatabase(
    file: File
): Promise<DatabaseUpdateResult> {
    const token = getAdminToken();
    if (!token) {
        throw new UnauthorizedError();
    }

    const formData = new FormData();
    formData.append("file", file);

    const response = await fetch(`${BACKEND_API_URL}/admin/database/update`, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${token}`,
        },
        body: formData,
    });

    if (response.status === 401) {
        clearAdminSession();
        throw new UnauthorizedError();
    }

    if (!response.ok) {
        throw new Error(
            await parseErrorMessage(
                response,
                "Cập nhật cơ sở dữ liệu thất bại."
            )
        );
    }

    return response.json() as Promise<DatabaseUpdateResult>;
}
