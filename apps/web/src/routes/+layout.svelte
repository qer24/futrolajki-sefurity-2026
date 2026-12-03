<script lang="ts">
	import { onMount } from 'svelte';
	import './layout.css';
	import { page } from '$app/state';
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';
	import * as Sidebar from '#lib/components/ui/sidebar/index.js';
	import AppSidebar from '#lib/components/AppSidebar.svelte';

	let { children, data }: LayoutProps = $props();
	let title = $derived(page.data.title ?? (page.status === 404 ? '404' : 'Błąd'));
	let isAuthPage = $derived(page.url.pathname === '/login' || page.url.pathname === '/register' || page.url.pathname === '/pending-role');
	let isPendingRoleUser = $derived(data.user?.rank === 'user');
	let now = $state<Date | null>(null);

	onMount(() => {
		const updateTime = () => (now = new Date());
		updateTime();
		const interval = window.setInterval(updateTime, 1000);

		return () => window.clearInterval(interval);
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>SecOps - {title}</title>
</svelte:head>

{#if isAuthPage || isPendingRoleUser}
	<main class="flex min-h-svh min-w-0 flex-1 flex-col bg-background">
		{@render children()}
	</main>
{:else}
	<Sidebar.Provider>
		<AppSidebar user={data.user} />
		<main class="flex min-h-svh min-w-0 flex-1 flex-col bg-background">
			<header class="sticky top-0 z-10 flex h-14 shrink-0 items-center border-b bg-background px-4">
				<Sidebar.Trigger />
				<h1
					class="absolute left-1/2 max-w-[calc(100%-10rem)] -translate-x-1/2 truncate text-center text-lg font-bold"
				>
					{title}
				</h1>
				<div
					class="ml-auto flex flex-col items-end gap-0.5 leading-tight tabular-nums sm:flex-row sm:items-center sm:gap-2"
				>
					<time class="text-md mr-0 font-medium md:mr-2 md:text-xl">
						{now?.toLocaleTimeString(undefined, {
							hourCycle: 'h23',
							hour: '2-digit',
							minute: '2-digit',
							second: '2-digit'
						})}
					</time>
					<time class="text-[10px] font-light text-muted-foreground md:text-xl"
						>{now?.toLocaleDateString()}</time
					>
				</div>
			</header>
			{@render children()}
			<footer class="mt-auto px-4 py-3 text-center text-xs text-muted-foreground">
				Made with 🦊 by <b>Arcy</b>
			</footer>
		</main>
	</Sidebar.Provider>
{/if}
