<script lang="ts">
	import { goto } from '$app/navigation';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { apiFetch } from '#lib/api.js';
	let error = $state('');
	let logoutDialogOpen = $state(false);
	let loggingOut = $state(false);

	function openLogoutDialog() {
		error = '';
		logoutDialogOpen = true;
	}

	async function logout() {
		error = '';
		loggingOut = true;
		try {
			const response = await apiFetch('/auth/logout', { method: 'POST' });
			if (!response.ok) {
				error = 'Nie udało się wylogować.';
				return;
			}
			await goto('/login', { invalidateAll: true });
		} catch {
			error = 'Nie udało się wylogować.';
		} finally {
			loggingOut = false;
		}
	}
</script>

<main class="flex min-h-svh flex-col items-center justify-center gap-6 px-6 text-center">
	<h1 class="text-2xl font-semibold">Oczekiwanie na przypisanie roli</h1>
	<p class="max-w-md text-muted-foreground">
		Twoje konto oczekuje na przypisanie roli przez administratora.
	</p>
	<Button variant="outline" onclick={openLogoutDialog}>Wyloguj się</Button>
</main>

<Dialog.Root bind:open={logoutDialogOpen}>
	<Dialog.Content class="bg-background">
		<Dialog.Header>
			<Dialog.Title>Wylogować się?</Dialog.Title>
			<Dialog.Description>Czy na pewno chcesz się wylogować?</Dialog.Description>
		</Dialog.Header>
		{#if error}
			<p class="text-sm text-destructive" role="alert">{error}</p>
		{/if}
		<Dialog.Footer>
			<Button variant="outline" disabled={loggingOut} onclick={() => (logoutDialogOpen = false)}>
				Anuluj
			</Button>
			<Button variant="destructive" disabled={loggingOut} onclick={logout}>
				{loggingOut ? 'Wylogowywanie…' : 'Wyloguj'}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
