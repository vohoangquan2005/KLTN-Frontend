// Kiểu dữ liệu cho chức năng điều khiển bản đồ WebGIS bằng giọng nói

export type VoiceStatus =
    | "idle"
    | "listening"
    | "processing"
    | "completed"
    | "error";

export type VoiceCommandType =
    | "FIND_NEARBY"
    | "SHOW_ALL_STATIONS"
    | "LOCATE_ME"
    | "CLEAR_ROUTE"
    | "FIND_ROUTE"
    | "FIND_ROUTE_MISSING"
    | "FILTER_POWER"
    | "FILTER_POWER_MISSING"
    | "UNKNOWN";

export interface ParsedVoiceCommand {
    type: VoiceCommandType;
    powerKw?: number;
    originQuery?: string;
    destinationQuery?: string;
    rawText: string;
    normalizedText: string;
}

export interface VoiceCommandExecutionResult {
    success: boolean;
    message: string;
}

export interface VoiceControlProps {
    onExecuteCommand: (
        command: ParsedVoiceCommand
    ) => Promise<VoiceCommandExecutionResult> | VoiceCommandExecutionResult;
    onNotification?: (
        type: "success" | "error" | "warning" | "info",
        message: string,
        duration?: number
    ) => void;
    onListeningChange?: (listening: boolean) => void;
}

// Khai báo kiểu Web Speech API cho TypeScript (không cần cài thêm package)
export interface SpeechRecognitionAlternativeLike {
    transcript: string;
    confidence: number;
}

export interface SpeechRecognitionResultLike {
    readonly length: number;
    readonly isFinal: boolean;
    [index: number]: SpeechRecognitionAlternativeLike;
}

export interface SpeechRecognitionResultListLike {
    readonly length: number;
    [index: number]: SpeechRecognitionResultLike;
}

export interface SpeechRecognitionEventLike extends Event {
    readonly resultIndex: number;
    readonly results: SpeechRecognitionResultListLike;
}

export interface SpeechRecognitionErrorEventLike extends Event {
    readonly error: string;
    readonly message: string;
}

export interface SpeechRecognitionInstance extends EventTarget {
    lang: string;
    continuous: boolean;
    interimResults: boolean;
    maxAlternatives: number;
    onstart: ((this: SpeechRecognitionInstance, ev: Event) => void) | null;
    onresult:
        | ((
              this: SpeechRecognitionInstance,
              ev: SpeechRecognitionEventLike
          ) => void)
        | null;
    onerror:
        | ((
              this: SpeechRecognitionInstance,
              ev: SpeechRecognitionErrorEventLike
          ) => void)
        | null;
    onend: ((this: SpeechRecognitionInstance, ev: Event) => void) | null;
    start: () => void;
    stop: () => void;
    abort: () => void;
}

export type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;
