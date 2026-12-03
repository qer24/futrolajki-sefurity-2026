import { apiFetch } from "#lib/api.js";

export interface NfcUser {
    id: number;
    nickname: string;
    rank: string;
}

export interface DutyResult {
    action: "started" | "ended";
    dutyId: number;
    startTime: string;
    endTime: string | null;
    durationSeconds: number | null;
}

export interface ScannedCard {
    uid: string | null;
    scannedAt: string;
    user: NfcUser | null;
    duty: DutyResult | null;
    dutyError: string | null;
}

type NfcSupport = "unknown" | "supported" | "unsupported";

interface NfcState {
    support: NfcSupport;
    scanning: boolean;
    lastCard: ScannedCard | null;
    error: string | null;
    scanError: string | null;
}

interface WebNfcReadingEvent extends Event {
    serialNumber: string;
}

interface WebNfcReader extends EventTarget {
    onreading: ((event: WebNfcReadingEvent) => void) | null;
    onreadingerror: (() => void) | null;
    scan(options?: { signal?: AbortSignal }): Promise<void>;
}

interface WebNfcWindow extends Window {
    NDEFReader?: new () => WebNfcReader;
}

export const nfc: NfcState = $state({
    support: "unknown",
    scanning: false,
    lastCard: null,
    error: null,
    scanError: null,
});

let controller: AbortController | null = null;

export function checkNfcSupport(): boolean {
    if (typeof window === "undefined" || typeof navigator === "undefined") {
        nfc.support = "unknown";
        return false;
    }

    if (!window.isSecureContext) {
        nfc.support = "unsupported";
        nfc.error = "Web NFC wymaga bezpiecznego połączenia HTTPS (localhost jest dozwolony).";
        return false;
    }

    const supported = typeof (window as WebNfcWindow).NDEFReader === "function";

    nfc.support = supported ? "supported" : "unsupported";
    nfc.error = supported
        ? null
        : "Web NFC jest niedostępne. Otwórz tę stronę w przeglądarce Chrome na systemie Android i włącz NFC w ustawieniach urządzenia.";
    return supported;
}

function describeNfcError(error: unknown): string {
    if (!(error instanceof Error)) return String(error);

    switch (error.name) {
        case "NotAllowedError":
            return "Dostęp do NFC został odrzucony lub zablokowany. Zezwól tej stronie na korzystanie z NFC, pozostaw ją na pierwszym planie i spróbuj ponownie.";
        case "NotSupportedError":
            return "To urządzenie lub przeglądarka nie obsługuje skanowania NFC. Użyj przeglądarki Chrome na systemie Android z włączonym NFC.";
        case "NotReadableError":
            return "System Android nie mógł uzyskać dostępu do czytnika NFC. Włącz NFC w ustawieniach, zamknij inne aplikacje NFC i spróbuj ponownie.";
        case "SecurityError":
            return "Przeglądarka zablokowała dostęp do NFC. Użyj HTTPS i upewnij się, że polityka uprawnień (Permissions-Policy) zezwala na NFC.";
        case "InvalidStateError":
            return "Czytnik NFC jest już w użyciu. Zatrzymaj bieżące skanowanie i spróbuj ponownie.";
        default:
            return error.message || "Nie udało się uruchomić skanowania NFC.";
    }
}

function normalizedUid(serialNumber: string | null | undefined): string | null {
    const uid = (serialNumber ?? "").replace(/[:\s-]/g, "").toUpperCase();
    return uid || null;
}

async function submitScan(
    serialNumber: string | null | undefined,
): Promise<void> {
    const uid = normalizedUid(serialNumber);

    nfc.scanError = null;
    try {
        const response = await apiFetch("/nfc/scan", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ uid }),
        });
        const result = await response.json();
        if (!response.ok) {
            throw new Error(
                typeof result.error === "string"
                    ? result.error
                    : `Skanowanie NFC nie powiodło się (HTTP ${response.status})`,
            );
        }

        nfc.lastCard = result as ScannedCard;
        nfc.error = null;
        nfc.scanError = null;
    } catch (error) {
        nfc.scanError =
            error instanceof Error
                ? error.message
                : "Nie udało się przetworzyć skanu NFC";
    }
}

export async function startNfcScan(): Promise<void> {
    if (nfc.scanning || controller) return;

    if (!checkNfcSupport()) {
        nfc.error =
            "Web NFC wymaga przeglądarki Chrome na systemie Android.";
        return;
    }

    const Reader = (window as WebNfcWindow).NDEFReader;
    if (!Reader) {
        nfc.error = "Web NFC nie jest dostępne w tej przeglądarce.";
        return;
    }

    const scanController = new AbortController();
    controller = scanController;
    nfc.error = null;
    nfc.scanning = true;

    try {
        const reader = new Reader();
        reader.onreading = (event) => {
            void submitScan(event.serialNumber);
        };
        reader.onreadingerror = () => {
            nfc.error =
                "Nie udało się odczytać tagu NFC. Użyj tagu zgodnego ze standardem NDEF.";
        };
        await reader.scan({ signal: scanController.signal });
    } catch (error) {
        if (!scanController.signal.aborted) {
            nfc.error = describeNfcError(error);
        }
        nfc.scanning = false;
        if (controller === scanController) controller = null;
    }
}

export function stopNfcScan(): void {
    controller?.abort();
    controller = null;
    nfc.scanning = false;
}
