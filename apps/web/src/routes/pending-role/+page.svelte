<script lang="ts">
	import { goto } from '$app/navigation';
	import { Button } from '#lib/components/ui/button/index.js';
	import { apiFetch } from '#lib/api.js';
	let error = $state('');

	async function logout() {
		error = '';
		try {
			const response = await apiFetch('/auth/logout', { method: 'POST' });
			if (!response.ok) {
				error = 'Nie udało się wylogować.';
				return;
			}
			await goto('/login', { invalidateAll: true });
		} catch {
			error = 'Nie udało się wylogować.';
		}
	}
</script>

<main class="flex min-h-svh flex-col items-center justify-center gap-6 px-6 text-center">
	<h1 class="text-2xl font-semibold">Oczekiwanie na przypisanie roli</h1>
	<p class="max-w-md text-muted-foreground">
		Twoje konto oczekuje na przypisanie roli przez administratora.
	</p>
	<Button variant="outline" onclick={logout}>Wyloguj się</Button>
	{#if error}
		<p class="text-sm text-destructive" role="alert">{error}</p>
	{/if}
</main>
