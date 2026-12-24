import type { Map as MapLibreMap, FilterSpecification } from "maplibre-gl";

const STATIONS_LAYER_ID = "stations-layer";
const filtersByMap = new WeakMap<MapLibreMap, Map<string, Set<string>>>();

function getFilters(map: MapLibreMap) {
    let filters = filtersByMap.get(map);
    if (!filters) {
        filters = new Map<string, Set<string>>();
        filtersByMap.set(map, filters);
    }
    return filters;
}

function apply(map: MapLibreMap) {
    if (!map.getLayer(STATIONS_LAYER_ID)) return;
    const filters = [...getFilters(map).values()];
    if (filters.length === 0) {
        map.setFilter(STATIONS_LAYER_ID, null);
        return;
    }
    const expressions = filters.map((ids) => [
        "in", ["to-string", ["get", "id"]], ["literal", [...ids]],
    ] as FilterSpecification);
    map.setFilter(
        STATIONS_LAYER_ID,
        (expressions.length === 1 ? expressions[0] : ["all", ...expressions]) as FilterSpecification
    );
}

// Áp dụng lại các bộ lọc hiện có khi layer trạm sạc vừa được khởi tạo.
export function reapplyStationLayerFilters(map: MapLibreMap) {
    apply(map);
}

// Mỗi chức năng sở hữu một bộ lọc; các bộ lọc được kết hợp bằng AND.
export function setStationLayerFilter(
    map: MapLibreMap,
    owner: string,
    stationIds: (string | number)[] | null
) {
    const filters = getFilters(map);
    if (stationIds === null) filters.delete(owner);
    else filters.set(owner, new Set(stationIds.map((id) => String(id))));
    apply(map);
}
