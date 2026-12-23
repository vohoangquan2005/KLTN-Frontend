// Hook để tìm kiếm địa điểm dựa trên từ khóa
import { useEffect, useState } from "react";

import type {
    LocationResult,
    GeoapifyResponse,
} from "@/src/types/location";

const GEOAPIFY_API_URL =
    "https://api.geoapify.com/v1/geocode/autocomplete";

interface UsePlaceSuggestionsReturn {
    suggestions: LocationResult[];
    loading: boolean;
    error: string | null;
}

export function usePlaceSuggestions(
    query: string,
    apiKey: string
): UsePlaceSuggestionsReturn {
    const [suggestions, setSuggestions] = useState<LocationResult[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const keyword = query.trim();

        if (!keyword || !apiKey || keyword.length < 2) {
            setSuggestions([]);
            setLoading(false);
            setError(null);
            return;
        }

        const controller = new AbortController();

        const timer = setTimeout(async () => {
            try {
                setLoading(true);
                setError(null);

                const params = new URLSearchParams({
                    text: keyword,
                    format: "json",
                    filter: "countrycode:vn",
                    lang: "vi",
                    limit: "5",
                    apiKey,
                });

                const response = await fetch(
                    `${GEOAPIFY_API_URL}?${params.toString()}`,
                    {
                        signal: controller.signal,
                    }
                );

                if (!response.ok) {
                    throw new Error(
                        "Không thể tìm kiếm địa điểm."
                    );
                }

                const data =
                    (await response.json()) as GeoapifyResponse;

                setSuggestions(data.results ?? []);
            } catch (err) {
                if (
                    err instanceof Error &&
                    err.name === "AbortError"
                ) {
                    return;
                }

                setSuggestions([]);
                setError(
                    err instanceof Error
                        ? err.message
                        : "Đã xảy ra lỗi khi tìm địa điểm."
                );
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }, 400);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [query, apiKey]);

    return {
        suggestions,
        loading,
        error,
    };
}
