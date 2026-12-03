<script>
    import { onMount } from "svelte";
    import { nfc, startNfcScan, stopNfcScan } from "#lib/nfc.svelte.js";
    import { Button } from "#lib/components/ui/button/index.ts";
    import * as Dialog from "#lib/components/ui/dialog/index.ts";

    onMount(() => {
        void startNfcScan();
        return stopNfcScan;
    });

    let copied = $state(false);
    let errorDialogOpen = $state(false);

    $effect(() => {
        if (nfc.scanError) errorDialogOpen = true;
    });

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
    <div class="flex items-start md:items-center justify-center md:justify-between flex-col md:flex-row">
        <h2 class="text-xl font-semibold">Czytnik NFC</h2>
        <div class="flex items-center gap-2 text-sm">
            <span
                    class="inline-block h-2.5 w-2.5 rounded-full"
                    class:bg-green-500={nfc.scanning}
                    class:bg-yellow-500={nfc.support === "supported" && !nfc.scanning}
                    class:bg-red-500={nfc.support === "unsupported" || !!nfc.error}
            ></span>
            {#if nfc.support === "unknown"}
                Sprawdzanie obsługi Web NFC…
            {:else if nfc.support === "unsupported"}
                Web NFC niedostępne
            {:else if nfc.error}
                Błąd NFC
            {:else if nfc.scanning}
                Skanowanie na tym urządzeniu
            {:else}
                Gotowy do skanowania
            {/if}
        </div>
    </div>

    {#if nfc.support === "supported"}
        <Button class="btn btn-sm" onclick={toggleScan}>
            {nfc.scanning ? "Zatrzymaj skanowanie" : "Rozpocznij skanowanie"}
        </Button>
    {:else if nfc.support === "unsupported"}
        <p class="text-sm opacity-70">
            Użyj przeglądarki Chrome na systemie Android, aby skanować tagi NFC.
        </p>
    {/if}

    {#if nfc.error}
        <div class="rounded-md border border-red-500/50 bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-200" role="alert">
            <p class="font-semibold">Czytnik NFC nie mógł uruchomić lub ukończyć skanowania</p>
            <p class="mt-1">{nfc.error}</p>
        </div>
    {/if}

    {#if shown}
        <div class="rounded bg-base-200 p-3 space-y-1 text-sm">
            <div class="font-medium">
                Ostatnio zeskanowany tag
            </div>
            <div>Numer seryjny: <code class="font-mono">{shown.uid ?? "nieudostępniony"}</code></div>
            <div>Zeskanowano: {new Date(shown.scannedAt).toLocaleString()}</div>
            <div>
                Właściciel:
                {#if shown.user}
                    <strong>{shown.user.nickname}</strong> ({shown.user.rank})
                {:else}
                    <em>niezarejestrowany tag</em>
                {/if}
            </div>

            {#if shown.uid}
                <button class="btn btn-sm mt-2" onclick={copyUid}>
                    {copied ? "Skopiowano!" : "Kopiuj UID"}
                </button>
            {/if}
        </div>
    {:else}
        {#if nfc.support === "supported"}
            <p class="text-sm opacity-70">Przyłóż kartę do czytnika…</p>
        {/if}
    {/if}
</div>

<Dialog.Root
    bind:open={() => errorDialogOpen, (open) => {
        errorDialogOpen = open;
        if (!open) nfc.scanError = null;
    }}
>
    <Dialog.Content class="bg-background">
        <Dialog.Header>
            <Dialog.Title>Błąd skanowania NFC</Dialog.Title>
            <Dialog.Description>{nfc.scanError}</Dialog.Description>
        </Dialog.Header>
        <Dialog.Footer>
            <Button variant="outline" onclick={() => (errorDialogOpen = false)}>
                Zamknij
            </Button>
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>
