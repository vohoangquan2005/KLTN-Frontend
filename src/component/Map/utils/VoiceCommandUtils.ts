// Phân tích câu lệnh giọng nói tiếng Việt bằng các điều kiện cơ bản

import type { ParsedVoiceCommand } from "@/src/types/voice";

export const VOICE_SAMPLE_COMMANDS = [
    "Tìm trạm sạc gần tôi",
    "Hiển thị tất cả trạm sạc",
    "Định vị tôi",
    "Tìm đường từ Quận 1 đến Thủ Đức",
    "Chỉ đường đến Đà Nẵng",
    "Xóa tuyến đường",
    "Lọc trạm sạc 120 kW",
];

function isCurrentLocationPhrase(text: string): boolean {
    const normalized = normalizeVoiceText(text);
    return (
        normalized === "day" ||
        normalized === "cho toi" ||
        normalized === "vi tri hien tai" ||
        normalized === "vi tri cua toi" ||
        normalized === "hien tai" ||
        normalized === "noi toi dang dung"
    );
}

function cleanPlaceQuery(text: string): string {
    return text.replace(/[!?.;:,]+$/g, "").replace(/\s+/g, " ").trim();
}

function normalizeVoiceText(text: string): string {
    return text
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[đĐ]/g, "d")
        .toLowerCase()
        .replace(/[!?.;:]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

function extractPowerKw(normalizedText: string): number | undefined {
    // Chuẩn hóa một số cách đọc phổ biến của số thập phân và đơn vị kW trên Chrome vi-VN
    const cleaned = normalizedText
        .replace(/(\d+)\s+(?:phay|cham)\s+(\d+)/g, "$1.$2")
        .replace(/(\d+),(\d+)/g, "$1.$2")
        .replace(/\b(?:ki lo oat|ky lo oat|kilowatt|kilowat|kilo oat)\b/g, "kw");

    const matchWithUnit = cleaned.match(/(\d+(?:\.\d+)?)\s*k\s*w\b/);
    if (matchWithUnit) {
        const value = Number(matchWithUnit[1]);
        if (Number.isFinite(value) && value > 0) {
            return value;
        }
    }

    // Dự phòng nếu người dùng chỉ nói "lọc trạm sạc 120" hoặc "lọc công suất 60"
    if (
        cleaned.includes("loc") ||
        cleaned.includes("cong suat")
    ) {
        const matchNumber = cleaned.match(/(\d+(?:\.\d+)?)/);
        if (matchNumber) {
            const value = Number(matchNumber[1]);
            if (Number.isFinite(value) && value > 0) {
                return value;
            }
        }
    }

    return undefined;
}

export function parseVoiceCommand(rawText: string): ParsedVoiceCommand {
    const normalizedText = normalizeVoiceText(rawText);

    if (!normalizedText) {
        return {
            type: "UNKNOWN",
            rawText,
            normalizedText,
        };
    }

    // 1. Xóa tuyến đường
    if (
        normalizedText.includes("xoa tuyen duong") ||
        normalizedText.includes("xoa hanh trinh") ||
        normalizedText.includes("huy tuyen duong") ||
        normalizedText.includes("xoa duong di") ||
        normalizedText.includes("bo tuyen duong") ||
        normalizedText.includes("tat tuyen duong")
    ) {
        return {
            type: "CLEAR_ROUTE",
            rawText,
            normalizedText,
        };
    }

    // 1B. Tìm / chỉ tuyến đường (giữ dấu tiếng Việt gốc để Geoapify tìm chính xác)
    const trimmedRaw = rawText.replace(/[!?.;:]+$/g, "").trim();

    const routeTwoPointsMatch = trimmedRaw.match(
        /^(?:tìm tuyến đường|tim tuyen duong|lập tuyến đường|lap tuyen duong|tìm đường|tim duong|chỉ đường|chi duong|dẫn đường|dan duong|đi|di)\s+(?:từ|tu)\s+(.+?)\s+(?:đến|den|tới|toi)\s+(.+)$/i
    );

    if (routeTwoPointsMatch) {
        const originRaw = cleanPlaceQuery(routeTwoPointsMatch[1]);
        const destinationRaw = cleanPlaceQuery(routeTwoPointsMatch[2]);

        if (destinationRaw) {
            return {
                type: "FIND_ROUTE",
                originQuery: isCurrentLocationPhrase(originRaw)
                    ? undefined
                    : originRaw,
                destinationQuery: destinationRaw,
                rawText,
                normalizedText,
            };
        }
    }

    const routeOnePointMatch = trimmedRaw.match(
        /^(?:tìm tuyến đường|tim tuyen duong|lập tuyến đường|lap tuyen duong|tìm đường|tim duong|chỉ đường|chi duong|dẫn đường|dan duong|đi|di)\s+(?:đến|den|tới|toi)\s+(.+)$/i
    );

    if (routeOnePointMatch) {
        const destinationRaw = cleanPlaceQuery(routeOnePointMatch[1]);

        if (destinationRaw) {
            return {
                type: "FIND_ROUTE",
                destinationQuery: destinationRaw,
                rawText,
                normalizedText,
            };
        }
    }

    if (
        normalizedText === "tim duong" ||
        normalizedText === "chi duong" ||
        normalizedText === "tim tuyen duong" ||
        normalizedText === "lap tuyen duong" ||
        normalizedText === "dan duong"
    ) {
        return {
            type: "FIND_ROUTE_MISSING",
            rawText,
            normalizedText,
        };
    }

    // 2. Hiển thị tất cả trạm sạc
    if (
        normalizedText.includes("hien thi tat ca tram") ||
        normalizedText.includes("hien thi toan bo tram") ||
        normalizedText.includes("hien tat ca tram") ||
        normalizedText.includes("hien toan bo tram") ||
        normalizedText.includes("hien lai tat ca") ||
        normalizedText.includes("hien lai toan bo") ||
        normalizedText.includes("xem tat ca tram") ||
        normalizedText.includes("xem toan bo tram") ||
        normalizedText.includes("tat ca tram sac") ||
        normalizedText.includes("toan bo tram sac") ||
        normalizedText.includes("xoa bo loc") ||
        normalizedText.includes("bo loc")
    ) {
        return {
            type: "SHOW_ALL_STATIONS",
            rawText,
            normalizedText,
        };
    }

    // 3. Tìm trạm sạc gần tôi
    if (
        normalizedText.includes("tram sac gan toi") ||
        normalizedText.includes("tram sac gan day") ||
        normalizedText.includes("tram gan toi") ||
        normalizedText.includes("tram gan day") ||
        normalizedText.includes("tram sac xung quanh") ||
        normalizedText.includes("tim tram gan")
    ) {
        return {
            type: "FIND_NEARBY",
            rawText,
            normalizedText,
        };
    }

    // 4. Định vị tôi
    if (
        normalizedText.includes("dinh vi toi") ||
        normalizedText.includes("dinh vi vi tri") ||
        normalizedText.includes("xac dinh vi tri") ||
        normalizedText.includes("vi tri cua toi") ||
        normalizedText.includes("vi tri hien tai") ||
        normalizedText.includes("lay vi tri") ||
        normalizedText.includes("toi o dau")
    ) {
        return {
            type: "LOCATE_ME",
            rawText,
            normalizedText,
        };
    }

    // 5. Lọc trạm sạc theo công suất (ví dụ: "Lọc trạm sạc 120 kW")
    if (
        normalizedText.includes("loc") ||
        normalizedText.includes("cong suat") ||
        /\b\d+(?:[.,]\d+)?\s*(?:k\s*w|kilowatt|kilowat|ki lo oat|ky lo oat)\b/.test(
            normalizedText
        )
    ) {
        const powerKw = extractPowerKw(normalizedText);
        if (powerKw !== undefined) {
            return {
                type: "FILTER_POWER",
                powerKw,
                rawText,
                normalizedText,
            };
        }

        return {
            type: "FILTER_POWER_MISSING",
            rawText,
            normalizedText,
        };
    }

    return {
        type: "UNKNOWN",
        rawText,
        normalizedText,
    };
}
