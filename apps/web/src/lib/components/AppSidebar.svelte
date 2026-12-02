<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import * as Sidebar from '#lib/components/ui/sidebar/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Moon from '@lucide/svelte/icons/moon';
	import Sun from '@lucide/svelte/icons/sun';
	import UserRound from '@lucide/svelte/icons/user-round';
	import Shield from '@lucide/svelte/icons/shield';
	import LogOut from '@lucide/svelte/icons/log-out';
	import { goto } from '$app/navigation';
	import { Button } from '#lib/components/ui/button/index.js';
	import { apiFetch } from '#lib/api.js';
	import type { AuthUser } from '#lib/auth.js';
	import { loadModuleAvailability, type ModuleAvailability } from '#lib/modules/availability.js';
	import { sidebarSections } from '#lib/navigation/sidebar.js';

	let { user }: { user: AuthUser | null } = $props();
	const SIDEBAR_SECTIONS_STORAGE_KEY = 'sidebar_sections_state';

	const sidebar = Sidebar.useSidebar();
	const homeHref = $derived(
		user?.rank === 'dowódca' || user?.rank === 'admin' ? resolve('/dashboard') : resolve('/duty')
	);
	const showAllSections = $derived(!sidebar.isMobile && sidebar.state === 'collapsed');
	let isDark = $state(false);
	let moduleAvailability = $state<ModuleAvailability | null>(null);
	let moduleConfigError = $state('');
	let logoutError = $state('');
	let logoutDialogOpen = $state(false);
	let loggingOut = $state(false);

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
		if (
			'requiresRole' in item &&
			item.requiresRole &&
			(!user || !item.requiresRole.some((role) => role === user.rank))
		) {
			return false;
		}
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
		const storedSections = localStorage.getItem(SIDEBAR_SECTIONS_STORAGE_KEY);
		if (storedSections) {
			let parsed: unknown = null;
			try {
				parsed = JSON.parse(storedSections);
			} catch (cause) {
				if (!(cause instanceof SyntaxError)) throw cause;
			}

			if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
				const expandedByTitle = new Map(
					Object.entries(parsed).filter(
						(entry): entry is [string, boolean] => typeof entry[1] === 'boolean'
					)
				);
				sections = sections.map((section) => ({
					...section,
					expanded: expandedByTitle.get(section.title) ?? section.expanded
				}));
			}
		}
		void loadAvailability();
	});

	function toggleSection(title: string) {
		const section = sections.find((item) => item.title === title);
		if (!section) return;

		section.expanded = !section.expanded;
		localStorage.setItem(
			SIDEBAR_SECTIONS_STORAGE_KEY,
			JSON.stringify(Object.fromEntries(sections.map((item) => [item.title, item.expanded])))
		);
	}

	function toggleTheme() {
		isDark = !isDark;
		document.documentElement.classList.toggle('dark', isDark);
		localStorage.setItem('theme', isDark ? 'dark' : 'light');
	}

	function openLogoutDialog() {
		logoutError = '';
		closeMobileSidebar();
		logoutDialogOpen = true;
	}

	async function logout() {
		logoutError = '';
		loggingOut = true;
		try {
			const response = await apiFetch('/auth/logout', { method: 'POST' });
			if (!response.ok) {
				logoutError = 'Nie udało się wylogować.';
				return;
			}
			await goto('/login');
		} catch {
			logoutError = 'Nie udało się wylogować.';
		} finally {
			loggingOut = false;
		}
	}
</script>

<Sidebar.Root collapsible="icon">
	<Sidebar.Header class="h-14 shrink-0 border-b">
		<a
			href={homeHref}
			class="flex h-10 items-center gap-3 rounded-lg px-2 font-semibold group-data-[collapsible=icon]:justify-center"
			onclick={closeMobileSidebar}
		>
			<span
				class="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground"
			>
				<Shield class="size-4" />
			</span>
			<span class="truncate group-data-[collapsible=icon]:hidden">SecOps</span>
		</a>
	</Sidebar.Header>
	<div class="mt-2"></div>
	<Sidebar.Content>
		{#if moduleConfigError}
			<p class="px-3 py-2 text-xs text-destructive" role="alert">{moduleConfigError}</p>
		{/if}
		{#each sections.filter( (section) => section.items.some(isItemAvailable) ) as section (section.title)}
			<Sidebar.Group>
				<button
					type="button"
					class="flex h-8 w-full items-center justify-between rounded-md px-3 text-xs font-medium text-sidebar-foreground/70 transition-colors group-data-[collapsible=icon]:hidden hover:text-sidebar-foreground"
					aria-expanded={showAllSections || section.expanded}
					onclick={() => toggleSection(section.title)}
				>
					<span>{section.title}</span>
					<ChevronDown
						class="size-4 transition-transform {showAllSections || section.expanded
							? ''
							: '-rotate-90'}"
					/>
				</button>
				{#if showAllSections || section.expanded}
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
											<a href={item.href} {...props}>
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
			<hr class="my-1" />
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
					<span class="block truncate text-sm font-medium">{user?.nickname ?? 'User'}</span>
					<span class="block truncate text-xs text-muted-foreground">{user?.rank ?? ''}</span>
				</span>
			</div>
			<Button
				variant="destructive"
				size="icon-sm"
				class="shrink-0"
				aria-label="Wyloguj"
				title="Wyloguj"
				onclick={openLogoutDialog}
			>
				<LogOut class="size-4" />
			</Button>
			<Button
				variant="secondary"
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

<Dialog.Root bind:open={logoutDialogOpen}>
	<Dialog.Content class="bg-background">
		<Dialog.Header>
			<Dialog.Title>Wylogować się?</Dialog.Title>
			<Dialog.Description>Czy na pewno chcesz się wylogować?</Dialog.Description>
		</Dialog.Header>
		{#if logoutError}
			<p class="text-sm text-destructive" role="alert">{logoutError}</p>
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
