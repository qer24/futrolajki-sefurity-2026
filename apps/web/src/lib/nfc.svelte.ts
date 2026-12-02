import { apiFetch } from "#lib/api.js";
import { SvelteMap } from "svelte/reactivity";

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

const TAP_COOLDOWN_MS = 5_000;

export const nfc: NfcState = $state({
    support: "unknown",
    scanning: false,
    lastCard: null,
    error: null,
});

let controller: AbortController | null = null;
const lastScanByUid = new SvelteMap<string, number>();

export function checkNfcSupport(): boolean {
    if (typeof window === "undefined" || typeof navigator === "undefined") {
        nfc.support = "unknown";
        return false;
    }

    if (!window.isSecureContext) {
        nfc.support = "unsupported";
        nfc.error = "Web NFC requires a secure HTTPS connection (localhost is allowed).";
        return false;
    }

    const supported = typeof (window as WebNfcWindow).NDEFReader === "function";

    nfc.support = supported ? "supported" : "unsupported";
    nfc.error = supported
        ? null
        : "Web NFC is unavailable. Open this page in Chrome on Android and enable NFC in Android settings.";
    return supported;
}

function describeNfcError(error: unknown): string {
    if (!(error instanceof Error)) return String(error);

    switch (error.name) {
        case "NotAllowedError":
            return "NFC access was denied or blocked. Allow NFC for this site, keep the page in the foreground, and try again.";
        case "NotSupportedError":
            return "This device or browser does not support NFC scanning. Use Chrome on Android with NFC enabled.";
        case "NotReadableError":
            return "Android could not access the NFC reader. Enable NFC in Android settings, close other NFC apps, and retry.";
        case "SecurityError":
            return "The browser blocked NFC access. Use HTTPS and ensure NFC is allowed by the site's Permissions-Policy.";
        case "InvalidStateError":
            return "The NFC reader is already in use. Stop the current scan and try again.";
        default:
            return error.message || "Unable to start NFC scanning.";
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
    const now = Date.now();

    for (const [recentUid, scannedAt] of lastScanByUid) {
        if (now - scannedAt >= TAP_COOLDOWN_MS) {
            lastScanByUid.delete(recentUid);
        }
    }

    if (uid && now - (lastScanByUid.get(uid) ?? 0) < TAP_COOLDOWN_MS) return;
    if (uid) lastScanByUid.set(uid, now);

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
                    : `NFC scan failed (HTTP ${response.status})`,
            );
        }

        nfc.lastCard = result as ScannedCard;
        nfc.error = null;
    } catch (error) {
        nfc.error =
            error instanceof Error
                ? error.message
                : "Unable to process NFC scan";
    }
}

export async function startNfcScan(): Promise<void> {
    if (nfc.scanning || controller) return;

    if (!checkNfcSupport()) {
        nfc.error =
            "Web NFC requires Chrome on Android and a secure HTTPS connection.";
        return;
    }

    const Reader = (window as WebNfcWindow).NDEFReader;
    if (!Reader) {
        nfc.error = "Web NFC is not available in this browser.";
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
                "The NFC tag could not be read. Use an NDEF-compatible tag.";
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
