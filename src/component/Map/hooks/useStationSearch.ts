import {
    useEffect,
    useState,
} from "react";

import type {
    StationFeature,
} from "@/src/types/station";

import {
    searchStations,
} from "@/src/component/Map/service/StationSearchService";

interface UseStationSearchReturn {
    results: StationFeature[];
    loading: boolean;
    error: string;
}

export function useStationSearch(
    keyword: string
): UseStationSearchReturn {
    const [results, setResults] = useState<StationFeature[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        const trimmedKeyword = keyword.trim();

        if (trimmedKeyword.length < 2) {
            setResults([]);
            setLoading(false);
            setError("");
            return;
        }

        const controller = new AbortController();

        const timeout = setTimeout(async () => {
            try {
                setLoading(true);
                setError("");

                const data = await searchStations(
                    trimmedKeyword,
                    controller.signal
                );

                setResults(data.features || []);
            } catch (err) {
                if (
                    err instanceof Error &&
                    err.name !== "AbortError"
                ) {
                    setResults([]);
                    setError(err.message);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }, 400);

        return () => {
            clearTimeout(timeout);
            controller.abort();
        };
    }, [keyword]);

    return {
        results,
        loading,
        error,
    };
}