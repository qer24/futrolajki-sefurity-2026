<script>
    import { onMount } from "svelte";
    import { nfc, startNfcScan, stopNfcScan } from "#lib/nfc.svelte.js";
    import {Button} from "#lib/components/ui/button/index.ts";

    onMount(() => {
        void startNfcScan();
        return stopNfcScan;
    });

    let copied = $state(false);

    async function copyUid() {
        if (!nfc.lastCard?.uid) return;
        await navigator.clipboard.writeText(nfc.lastCard.uid);
        copied = true;
        setTimeout(() => (copied = false), 1500);
    }

    function toggleScan() {
        if (nfc.scanning) stopNfcScan();
        else void startNfcScan();
    }

    const shown = $derived(nfc.lastCard);
</script>

<div class="rounded-lg border p-4 space-y-3">
    <div class="flex items-center justify-between">
        <h2 class="text-xl font-semibold">NFC Reader</h2>
        <div class="flex items-center gap-2 text-sm">
            <span
                    class="inline-block h-2.5 w-2.5 rounded-full"
                    class:bg-green-500={nfc.scanning}
                    class:bg-yellow-500={nfc.support === "supported" && !nfc.scanning}
                    class:bg-red-500={nfc.support === "unsupported" || !!nfc.error}
            ></span>
            {#if nfc.support === "unknown"}
                Checking Web NFC support…
            {:else if nfc.support === "unsupported"}
                Web NFC unavailable
            {:else if nfc.error}
                NFC error
            {:else if nfc.scanning}
                Scanning on this device
            {:else}
                Ready to scan
            {/if}
        </div>
    </div>

    {#if nfc.support === "supported"}
        <Button class="btn btn-sm" onclick={toggleScan}>
            {nfc.scanning ? "Stop scanning" : "Start scanning"}
        </Button>
    {:else if nfc.support === "unsupported"}
        <p class="text-sm opacity-70">
            Use Chrome on Android over HTTPS to scan NFC tags.
        </p>
    {/if}

    {#if nfc.error}
        <div class="rounded-md border border-red-500/50 bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-200" role="alert">
            <p class="font-semibold">NFC reader could not start or complete a scan</p>
            <p class="mt-1">{nfc.error}</p>
        </div>
    {/if}

    {#if shown}
        <div class="rounded bg-base-200 p-3 space-y-1 text-sm">
            <div class="font-medium">
                Last scanned tag
            </div>
            <div>Serial number: <code class="font-mono">{shown.uid ?? "not exposed"}</code></div>
            <div>Scanned: {new Date(shown.scannedAt).toLocaleString()}</div>
            <div>
                Owner:
                {#if shown.user}
                    <strong>{shown.user.nickname}</strong> ({shown.user.rank})
                {:else}
                    <em>unregistered tag</em>
                {/if}
            </div>

            {#if shown.uid}
                <button class="btn btn-sm mt-2" onclick={copyUid}>
                    {copied ? "Copied!" : "Copy UID"}
                </button>
            {/if}
        </div>
    {:else}
        <p class="text-sm opacity-70">Tap a card on the reader…</p>
    {/if}
</div>
