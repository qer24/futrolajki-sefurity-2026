<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { Button } from '#lib/components/ui/button/index.js';
	import { FieldGroup, Field } from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { apiFetch } from '#lib/api.js';
	import { cn, type WithElementRef } from '#lib/utils.js';
	import LogIn from '@lucide/svelte/icons/log-in';
	import type { HTMLAttributes } from 'svelte/elements';

	let {
		ref = $bindable(null),
		class: className,
		mode = 'login',
		...restProps
	}: WithElementRef<HTMLAttributes<HTMLDivElement>> & {
		mode?: 'login' | 'register';
	} = $props();

	const id = $props.id();
	const isRegister = $derived(mode === 'register');
	let nickname = $state('');
	let password = $state('');
	let loading = $state(false);
	let error = $state('');

	async function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		error = '';
		loading = true;

		try {
			const response = await apiFetch(isRegister ? '/auth/register' : '/auth/login', {
				method: 'POST',
				headers: {
					'content-type': 'application/json'
				},
				body: JSON.stringify({ nickname, password })
			});

			const payload = (await response.json()) as { error?: string };
			if (!response.ok) {
				error = payload.error ?? 'Nie udało się zalogować.';
				return;
			}

			if (isRegister) {
				await goto('/pending-role');
				return;
			}

			const returnTo = page.url.searchParams.get('redirect');
			const destination =
				returnTo?.startsWith('/') && !returnTo.startsWith('//') && !returnTo.startsWith('/\\')
					? returnTo
					: '/duty';
			await goto(destination, { invalidateAll: true });
		} catch {
			error = 'Nie udało się połączyć z API';
		} finally {
			loading = false;
		}
	}
</script>

<div class={cn('flex flex-col gap-6', className)} bind:this={ref} {...restProps}>
	<form onsubmit={handleSubmit}>
		<FieldGroup>
			<Field>
				<label for="nickname-{id}" class="text-sm font-medium">Pseudonim</label>
				<Input
					id="nickname-{id}"
					bind:value={nickname}
					type="text"
					autocomplete="username"
					maxlength={50}
					required
				/>
			</Field>
			<Field>
				<label for="password-{id}" class="text-sm font-medium">Hasło</label>
				<Input
					id="password-{id}"
					bind:value={password}
					type="password"
					autocomplete={isRegister ? 'new-password' : 'current-password'}
					minlength={isRegister ? 8 : undefined}
					maxlength={128}
					required={isRegister}
				/>
			</Field>
			<Button type="submit" disabled={loading}>
				<LogIn />
				{isRegister ? 'Zarejestruj się' : 'Zaloguj się'}
			</Button>
			{#if error}
				<p class="text-sm text-red-500" role="alert">{error}</p>
			{/if}
		</FieldGroup>
	</form>
	<p class="text-sm text-muted-foreground">
		{#if isRegister}
			Masz już konto? <a class="text-primary underline" href="/login">Zaloguj się</a>
		{:else}
			Nie masz konta? <a class="text-primary underline" href="/register">Zarejestruj się</a>
		{/if}
	</p>
</div>
