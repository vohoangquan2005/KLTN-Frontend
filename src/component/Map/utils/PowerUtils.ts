// Định dạng và phân loại mức công suất trạm sạc

export function formatPowerKw(powerKw: number): string {
    if (!Number.isFinite(powerKw)) {
        return "Không rõ";
    }

    const formatted = Number.isInteger(powerKw)
        ? String(powerKw)
        : powerKw.toLocaleString("vi-VN", {
            maximumFractionDigits: 2,
        });

    return `${formatted} kW`;
}

export function getPowerTier(powerKw: number): {
    label: string;
    badgeClass: string;
    textClass: string;
} {
    if (powerKw <= 22) {
        return {
            label: "Sạc thường (AC)",
            badgeClass: "bg-emerald-50 border-emerald-200 text-emerald-700",
            textClass: "text-emerald-600",
        };
    }

    if (powerKw <= 100) {
        return {
            label: "Sạc nhanh (DC)",
            badgeClass: "bg-blue-50 border-blue-200 text-blue-700",
            textClass: "text-blue-600",
        };
    }

    return {
        label: "Siêu nhanh (DC)",
        badgeClass: "bg-amber-50 border-amber-200 text-amber-700",
        textClass: "text-amber-600",
    };
}

