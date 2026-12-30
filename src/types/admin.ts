export interface AdminUser {
    username: string;
}

export interface LoginResponse {
    accessToken: string;
    user: AdminUser;
}

export interface DatabaseUpdateLog {
    id: string;
    file_name: string;
    status: "success" | "failed";
    total_placemarks: number;
    inserted_stations: number;
    updated_stations: number;
    total_specs: number;
    error_message: string | null;
    updated_by: string | null;
    completed_at: string;
}

export interface DashboardStats {
    totalStations: number;
    totalSpecs: number;
    totalPorts: number;
    lastUpdate: DatabaseUpdateLog | null;
    recentLogs: DatabaseUpdateLog[];
}

export interface DatabaseUpdateResult {
    message: string;
    fileName: string;
    excelFileName?: string;
    excelPath?: string;
    totalPlacemarks: number;
    validStations: number;
    skippedRows: number;
    insertedStations: number;
    updatedStations: number;
    totalSpecs: number;
    completedAt: string;
}
