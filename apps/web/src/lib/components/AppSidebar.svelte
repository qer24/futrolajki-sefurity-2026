<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import * as Sidebar from '#lib/components/ui/sidebar/index.js';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Moon from '@lucide/svelte/icons/moon';
	import Sun from '@lucide/svelte/icons/sun';
	import UserRound from '@lucide/svelte/icons/user-round';
	import Shield from '@lucide/svelte/icons/shield';
	import { Button } from '#lib/components/ui/button/index.js';
	import { loadModuleAvailability, type ModuleAvailability } from '#lib/modules/availability.js';
	import { sidebarSections } from '#lib/navigation/sidebar.js';

	const sidebar = Sidebar.useSidebar();
	let isDark = $state(false);
	let moduleAvailability = $state<ModuleAvailability | null>(null);
	let moduleConfigError = $state('');

	let sections = $state(
		sidebarSections.map((section) => ({
			...section,
			expanded: true
		}))
	);

	async function loadAvailability() {
		try {
			moduleAvailability = await loadModuleAvailability();
		} catch {
			moduleConfigError = 'Nie udało się załadować konfiguracji modułów.';
		}
	}

	function isItemAvailable(item: (typeof sidebarSections)[number]['items'][number]) {
		if (!('requiresModule' in item) || item.requiresModule === undefined) return true;
		return (
			moduleAvailability !== null &&
			!moduleAvailability.disabledModules.includes(item.requiresModule)
		);
	}

	const isActive = (href: string) => page.url.pathname.startsWith(href);

	function closeMobileSidebar() {
		if (sidebar.isMobile) {
			sidebar.setOpenMobile(false);
		}
	}

	onMount(() => {
		isDark = localStorage.getItem('theme') === 'dark';
		document.documentElement.classList.toggle('dark', isDark);
		void loadAvailability();
	});

	function toggleTheme() {
		isDark = !isDark;
		document.documentElement.classList.toggle('dark', isDark);
		localStorage.setItem('theme', isDark ? 'dark' : 'light');
	}
</script>

<Sidebar.Root collapsible="icon">
	<Sidebar.Header class="h-14 shrink-0 border-b">
		<a
			href={resolve('/dashboard')}
			class="flex h-10 items-center gap-3 rounded-lg px-2 font-semibold group-data-[collapsible=icon]:justify-center"
			onclick={closeMobileSidebar}
		>
			<span
				class="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground"
			>
				<Shield class="size-4" />
			</span>
			<span class="truncate group-data-[collapsible=icon]:hidden">Futrolajki</span>
		</a>
	</Sidebar.Header>
	<Sidebar.Content>
		{#if moduleConfigError}
			<p class="px-3 py-2 text-xs text-destructive" role="alert">{moduleConfigError}</p>
		{/if}
		{#each sections as section (section.title)}
			<Sidebar.Group>
				<button
					type="button"
					class="flex h-8 w-full items-center justify-between rounded-md px-3 text-xs font-medium text-sidebar-foreground/70 transition-colors group-data-[collapsible=icon]:hidden hover:text-sidebar-foreground"
					aria-expanded={section.expanded}
					onclick={() => (section.expanded = !section.expanded)}
				>
					<span>{section.title}</span>
					<ChevronDown class="size-4 transition-transform {section.expanded ? '' : '-rotate-90'}" />
				</button>
				{#if section.expanded}
					<Sidebar.GroupContent>
						<Sidebar.Menu>
							{#each section.items.filter(isItemAvailable) as item (item.href)}
								<Sidebar.MenuItem>
									<Sidebar.MenuButton
										isActive={isActive(item.href)}
										tooltipContent={item.title}
										onclick={closeMobileSidebar}
									>
										{#snippet child({ props })}
											<a href={resolve(item.href)} {...props}>
												<item.icon />
												<span>{item.title}</span>
											</a>
										{/snippet}
									</Sidebar.MenuButton>
								</Sidebar.MenuItem>
							{/each}
						</Sidebar.Menu>
					</Sidebar.GroupContent>
				{/if}
			</Sidebar.Group>
		{/each}
	</Sidebar.Content>
	<Sidebar.Footer class="border-t">
		<div
			class="flex items-center gap-1 rounded-lg p-1 group-data-[collapsible=icon]:justify-center"
		>
			<div class="flex min-w-0 flex-1 items-center gap-3 p-1 group-data-[collapsible=icon]:hidden">
				<span
					class="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"
				>
					<UserRound class="size-4" />
				</span>
				<span class="min-w-0 group-data-[collapsible=icon]:hidden">
					<span class="block truncate text-sm font-medium">Administrator</span>
					<span class="block truncate text-xs text-muted-foreground">Futrolajki</span>
				</span>
			</div>
			<Button
				variant="ghost"
				size="icon-sm"
				class="shrink-0"
				aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
				aria-pressed={isDark}
				title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
				onclick={toggleTheme}
			>
				{#if isDark}
					<Sun class="size-4" />
				{:else}
					<Moon class="size-4" />
				{/if}
			</Button>
		</div>
	</Sidebar.Footer>
</Sidebar.Root>
