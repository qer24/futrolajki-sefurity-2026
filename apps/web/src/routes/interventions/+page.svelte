<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { onMount } from 'svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { loadModuleAvailability } from '#lib/modules/availability.js';
	import {
		deleteInterventionNote,
		loadInterventionNotes,
		saveInterventionNote,
		type InterventionInput,
		type InterventionNote
	} from '#lib/modules/interventions/intervention-data.js';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import ArrowUpDown from '@lucide/svelte/icons/arrow-up-down';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash2 from '@lucide/svelte/icons/trash-2';

	type SortKey = 'event_time' | 'place' | 'badge_ids' | 'note_type';
	type FormData = Omit<InterventionInput, 'badge_ids' | 'event_time'> & {
		event_time: string;
		event_date: string;
		different_day: boolean;
		badge_ids: string;
	};

	let notes = $state<InterventionNote[]>([]);
	let loading = $state(true);
	let saving = $state(false);
	let error = $state('');
	let moduleStatus = $state<'loading' | 'enabled' | 'disabled' | 'error'>('loading');
	let dialogOpen = $state(false);
	let detailsDialogOpen = $state(false);
	let selectedNote = $state<InterventionNote | null>(null);
	let editingId = $state<number | null>(null);
	let search = $state('');
	let viewMode = $state<'table' | 'badge'>('table');
	let sortKey = $state<SortKey>('event_time');
	let sortDirection = $state<'asc' | 'desc'>('desc');
	let form = $state<FormData>(emptyForm());

	function localDateString(date: Date): string {
		const year = date.getFullYear();
		const month = String(date.getMonth() + 1).padStart(2, '0');
		const day = String(date.getDate()).padStart(2, '0');
		return `${year}-${month}-${day}`;
	}

	function emptyForm(): FormData {
		const now = new Date();
		return {
			event_time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
			event_date: localDateString(now),
			different_day: false,
			place: '',
			badge_ids: '',
			note_type: '',
			description: '',
			actions_taken: '',
			summoned_medical: false,
			summoned_police: false,
			summoned_organization: false,
			confidential: false,
			additional_notes: ''
		};
	}

	async function initializePage() {
		try {
			const availability = await loadModuleAvailability();
			if (availability.disabledModules.includes('interventions')) {
				moduleStatus = 'disabled';
				await goto(resolve('/duty'), { replaceState: true });
				return;
			}
			moduleStatus = 'enabled';
			notes = await loadInterventionNotes();
		} catch (cause) {
			moduleStatus = 'error';
			error = cause instanceof Error ? cause.message : 'Unable to load intervention notes.';
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		void initializePage();
	});

	function formatTime(value: string): string {
		const date = new Date(value);
		if (Number.isNaN(date.getTime())) return value;
		return date.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
	}

	function formatDate(value: string): string {
		const date = new Date(value);
		if (Number.isNaN(date.getTime())) return '—';
		return date.toLocaleDateString('pl-PL');
	}

	function formatDateTime(value: string): string {
		return `${formatTime(value)} ${formatDate(value)}`;
	}

	function compareNotes(a: InterventionNote, b: InterventionNote, key: SortKey): number {
		switch (key) {
			case 'event_time':
				return new Date(a.event_time).getTime() - new Date(b.event_time).getTime();
			case 'place':
				return a.place.localeCompare(b.place, 'pl');
			case 'badge_ids':
				return a.badge_ids.join(', ').localeCompare(b.badge_ids.join(', '), 'pl');
			case 'note_type':
				return a.note_type.localeCompare(b.note_type, 'pl');
		}
	}

	function setSort(key: SortKey) {
		if (sortKey === key) {
			sortDirection = sortDirection === 'asc' ? 'desc' : 'asc';
			return;
		}
		sortKey = key;
		sortDirection = key === 'event_time' ? 'desc' : 'asc';
	}

	const filteredNotes = $derived.by(() => {
		const query = search.trim().toLocaleLowerCase('pl');
		const matching = notes.filter((note) => {
			if (!query) return true;
			return [
				note.event_time,
				formatDateTime(note.event_time),
				note.place,
				note.badge_ids.join(' '),
				note.note_type,
				note.description,
				note.actions_taken,
				note.additional_notes
			].some((value) => value.toLocaleLowerCase('pl').includes(query));
		});
		const direction = sortDirection === 'asc' ? 1 : -1;
		return matching.sort((a, b) => direction * compareNotes(a, b, sortKey));
	});

	const badgeGroups = $derived.by(() => {
		const notesByBadge = new Map<string | null, InterventionNote[]>();
		const query = search.trim().toLocaleLowerCase('pl');
		const badgeIdMatchesQuery =
			query.length > 0 &&
			filteredNotes.some((note) =>
				note.badge_ids.some((badgeId) => badgeId.toLocaleLowerCase('pl').includes(query))
			);

		for (const note of filteredNotes) {
			const badgeIds: Array<string | null> = note.badge_ids.length ? note.badge_ids : [null];
			const visibleBadgeIds = badgeIdMatchesQuery
				? badgeIds.filter(
						(badgeId) =>
							badgeId !== null && badgeId.toLocaleLowerCase('pl').includes(query)
					)
				: badgeIds;
			for (const badgeId of visibleBadgeIds) {
				const groupNotes = notesByBadge.get(badgeId) ?? [];
				groupNotes.push(note);
				notesByBadge.set(badgeId, groupNotes);
			}
		}
		return [...notesByBadge.entries()]
			.map(([badgeId, groupNotes]) => ({ badgeId, notes: groupNotes }))
			.sort((a, b) => {
				if (a.badgeId === null) return b.badgeId === null ? 0 : 1;
				if (b.badgeId === null) return -1;
				return a.badgeId.localeCompare(b.badgeId, 'pl');
			});
	});

	function openCreateDialog() {
		editingId = null;
		form = emptyForm();
		error = '';
		dialogOpen = true;
	}

	function openDetailsDialog(note: InterventionNote) {
		selectedNote = note;
		detailsDialogOpen = true;
	}

	function openEditDialog(note: InterventionNote) {
		editingId = note.id;
		const [eventDate, eventTime = ''] = note.event_time.split('T');
		form = {
			event_time: eventTime.slice(0, 5),
			event_date: eventDate,
			different_day: eventDate !== localDateString(new Date()),
			place: note.place,
			badge_ids: note.badge_ids.join(', '),
			note_type: note.note_type,
			description: note.description,
			actions_taken: note.actions_taken,
			summoned_medical: note.summoned_medical,
			summoned_police: note.summoned_police,
			summoned_organization: note.summoned_organization,
			confidential: note.confidential,
			additional_notes: note.additional_notes
		};
		error = '';
		dialogOpen = true;
	}

	async function saveNote(event: SubmitEvent) {
		event.preventDefault();
		saving = true;
		error = '';
		const input: InterventionInput = {
			event_time: `${form.different_day ? form.event_date : localDateString(new Date())}T${form.event_time}`,
			place: form.place.trim(),
			badge_ids: form.badge_ids
				.split(/[,\n;]/)
				.map((badgeId) => badgeId.trim())
				.filter(Boolean),
			note_type: form.note_type.trim(),
			description: form.description.trim(),
			actions_taken: form.actions_taken.trim(),
			summoned_medical: form.summoned_medical,
			summoned_police: form.summoned_police,
			summoned_organization: form.summoned_organization,
			confidential: form.confidential,
			additional_notes: form.additional_notes.trim()
		};

		try {
			const saved = await saveInterventionNote(input, editingId ?? undefined);
			if (editingId === null) notes = [...notes, saved];
			else notes = notes.map((note) => (note.id === saved.id ? saved : note));
			dialogOpen = false;
		} catch (cause) {
			error = cause instanceof Error ? cause.message : 'Unable to save intervention note.';
		} finally {
			saving = false;
		}
	}

	async function removeNote(note: InterventionNote) {
		if (!window.confirm(`Czy na pewno usunąć notatkę z ${formatDateTime(note.event_time)}?`)) {
			return;
		}
		error = '';
		try {
			await deleteInterventionNote(note.id);
			notes = notes.filter((item) => item.id !== note.id);
		} catch (cause) {
			error = cause instanceof Error ? cause.message : 'Unable to delete intervention note.';
		}
	}
</script>

{#snippet sortHead(label: string, key: SortKey)}
	<Table.Head
		aria-sort={sortKey === key ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
	>
		<button
			type="button"
			class="-ml-1 inline-flex items-center gap-1 rounded px-1 py-0.5 hover:bg-muted"
			onclick={() => setSort(key)}
		>
			{label}
			{#if sortKey === key}
				{#if sortDirection === 'asc'}
					<ArrowUp class="size-3.5" />
				{:else}
					<ArrowDown class="size-3.5" />
				{/if}
			{:else}
				<ArrowUpDown class="size-3.5 text-muted-foreground/50" />
			{/if}
		</button>
	</Table.Head>
{/snippet}

{#snippet noteDetails(note: InterventionNote)}
	<dl class="grid grid-cols-2 gap-x-4 gap-y-5 text-sm">
		<div class="min-w-0">
			<dt class="text-xs font-medium text-muted-foreground">Godzina</dt>
			<dd class="mt-1 font-medium tabular-nums">{formatTime(note.event_time)}</dd>
		</div>
		<div class="min-w-0">
			<dt class="text-xs font-medium text-muted-foreground">Data</dt>
			<dd class="mt-1 font-medium">{formatDate(note.event_time)}</dd>
		</div>
		<hr class="col-span-2 border-border/70" />
		<div class="min-w-0">
			<dt class="text-xs font-medium text-muted-foreground">Miejsce</dt>
			<dd class="mt-1 break-words">{note.place}</dd>
		</div>
		<div class="min-w-0">
			<dt class="text-xs font-medium text-muted-foreground">Typ notatki</dt>
			<dd class="mt-1 break-words">{note.note_type}</dd>
		</div>
		<div class="col-span-2 min-w-0">
			<dt class="text-xs font-medium text-muted-foreground">ID badge osób powiązanych</dt>
			<dd class="mt-1 font-mono text-xs break-all">{note.badge_ids.join(', ') || '—'}</dd>
		</div>
		<hr class="col-span-2 border-border/70" />
		<div class="col-span-2 min-w-0 rounded-lg border border-border bg-muted/30 p-3">
			<dt class="text-xs font-medium text-muted-foreground">Opis</dt>
			<dd class="mt-2 leading-relaxed break-words whitespace-pre-wrap">{note.description}</dd>
		</div>
		<div class="col-span-2 min-w-0 rounded-lg border border-border bg-muted/30 p-3">
			<dt class="text-xs font-medium text-muted-foreground">Podjęte działania</dt>
			<dd class="mt-2 leading-relaxed break-words whitespace-pre-wrap">
				{note.actions_taken || '—'}
			</dd>
		</div>
		<div class="col-span-2 min-w-0">
			<dt class="text-xs font-medium text-muted-foreground">Dodatkowe notatki</dt>
			<dd class="mt-1 leading-relaxed break-words whitespace-pre-wrap">
				{note.additional_notes || '—'}
			</dd>
		</div>
		<hr class="col-span-2 border-border/70" />
		<div class="min-w-0">
			<dt class="text-xs font-medium text-muted-foreground">Wezwano na miejsce</dt>
			<dd class="mt-1 break-words">
				{[
					note.summoned_medical ? 'Zespół medyczny' : '',
					note.summoned_police ? 'Policję' : '',
					note.summoned_organization ? 'Organizatora' : ''
				]
					.filter(Boolean)
					.join(', ') || 'Nikogo'}
			</dd>
		</div>
	</dl>
{/snippet}

{#snippet noteActions(note: InterventionNote)}
	<div class="flex flex-wrap gap-2">
		<Button variant="outline" size="sm" onclick={() => openEditDialog(note)}>
			<Pencil /> Edytuj
		</Button>
		<Button variant="destructive" size="sm" onclick={() => removeNote(note)}>
			<Trash2 /> Usuń
		</Button>
	</div>
{/snippet}

{#snippet noteControls(note: InterventionNote)}
	<div class="flex flex-wrap gap-2">
		<Button variant="outline" size="sm" onclick={() => openDetailsDialog(note)}>Szczegóły</Button>
		{@render noteActions(note)}
	</div>
{/snippet}

{#snippet noteOverview(note: InterventionNote)}
	<dl class="grid min-w-0 grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
		<div class="min-w-0">
			<dt class="text-xs font-medium text-muted-foreground">Typ interwencji</dt>
			<dd class="mt-0.5 break-words font-medium">{note.note_type}</dd>
		</div>
		<div class="min-w-0">
			<dt class="text-xs font-medium text-muted-foreground">Miejsce</dt>
			<dd class="mt-0.5 break-words">{note.place}</dd>
		</div>
		<div class="min-w-0">
			<dt class="text-xs font-medium text-muted-foreground">ID badge</dt>
			<dd class="mt-0.5 break-all font-mono text-xs">{note.badge_ids.join(', ') || '—'}</dd>
		</div>
		<div class="min-w-0">
			<dt class="text-xs font-medium text-muted-foreground">Godzina i data</dt>
			<dd class="mt-0.5 whitespace-nowrap text-xs">{formatDateTime(note.event_time)}</dd>
		</div>
	</dl>
{/snippet}

{#if moduleStatus === 'loading'}
	<p class="px-6 py-8 text-sm" role="status">Ładowanie modułu…</p>
{:else if moduleStatus === 'error'}
	<p class="px-6 py-8 text-sm text-destructive" role="alert">{error}</p>
{/if}

<section class="w-full space-y-4 px-6 py-8 lg:px-10" hidden={moduleStatus !== 'enabled'}>
	<div class="flex flex-wrap items-end justify-between gap-4">
		<div class="flex flex-wrap items-end gap-3">
			<div class="grid gap-1.5">
				<Label for="intervention-search">Szukaj notatek</Label>
				<Input id="intervention-search" bind:value={search} placeholder="Miejsce, typ, ID badge…" />
			</div>
			<div class="grid gap-1.5">
				<Label for="intervention-view">Widok</Label>
				<Select.Root type="single" bind:value={viewMode}>
					<Select.Trigger id="intervention-view" class="min-w-52">
						{viewMode === 'table' ? 'Lista notatek' : 'Grupuj według ID badge'}
					</Select.Trigger>
					<Select.Content>
						<Select.Item value="table" label="Lista notatek">Lista notatek</Select.Item>
						<Select.Item value="badge" label="Grupuj według ID badge">
							Grupuj według ID badge
						</Select.Item>
					</Select.Content>
				</Select.Root>
			</div>
		</div>
		<Button onclick={openCreateDialog}><Plus /> Dodaj notatkę</Button>
	</div>

	{#if error}
		<p
			class="rounded-lg border border-destructive/30 px-4 py-3 text-sm text-destructive"
			role="alert"
		>
			{error}
		</p>
	{/if}

	{#if loading}
		<p class="text-sm" role="status">Ładowanie notatek…</p>
	{:else if viewMode === 'table'}
		<div class="overflow-x-auto rounded-lg border">
			<Table.Root>
				<Table.Header>
					<Table.Row>
						{@render sortHead('Godzina, data', 'event_time')}
						{@render sortHead('Miejsce', 'place')}
						{@render sortHead('ID badge', 'badge_ids')}
						{@render sortHead('Typ', 'note_type')}
						<Table.Head>Akcje</Table.Head>
					</Table.Row>
				</Table.Header>
				<Table.Body>
					{#each filteredNotes as note (note.id)}
						<Table.Row>
							<Table.Cell class="font-mono text-xs whitespace-nowrap">
								{formatDateTime(note.event_time)}
							</Table.Cell>
							<Table.Cell>{note.place}</Table.Cell>
							<Table.Cell class="font-mono text-xs">{note.badge_ids.join(', ') || '—'}</Table.Cell>
							<Table.Cell>{note.note_type}</Table.Cell>
							<Table.Cell>
								{@render noteControls(note)}
							</Table.Cell>
						</Table.Row>
					{:else}
						<Table.Row>
							<Table.Cell colspan={5} class="h-24 text-center text-muted-foreground">
								Brak notatek do wyświetlenia.
							</Table.Cell>
						</Table.Row>
					{/each}
				</Table.Body>
			</Table.Root>
		</div>
	{:else}
		<div class="space-y-3">
			{#each badgeGroups as group (group.badgeId ?? 'no-badge-id')}
				<details class="rounded-lg border bg-card">
					<summary
						class="flex cursor-pointer flex-wrap items-center justify-between gap-2 px-4 py-3 font-medium"
					>
						<span class="inline-flex items-center gap-2">
							<ChevronDown class="badge-group-arrow size-4 shrink-0 transition-transform" />
							<span class="font-mono">{group.badgeId ?? 'Brak ID badge'}</span>
						</span>
						<span class="text-sm text-muted-foreground">
							{group.notes.length}
							{group.notes.length === 1 ? 'notatka' : 'notatek'}
						</span>
					</summary>
					<div class="space-y-3 border-t p-4">
						{#each group.notes as note, index (`${group.badgeId ?? 'none'}-${note.id}-${index}`)}
							<article class="space-y-3 rounded-lg border p-4">
								<div class="flex flex-wrap items-start justify-between gap-3">
									{@render noteOverview(note)}
								</div>
								<div class="border-t pt-3">{@render noteControls(note)}</div>
							</article>
						{/each}
					</div>
				</details>
			{:else}
				<p class="rounded-lg border px-4 py-10 text-center text-muted-foreground">
					Brak notatek do wyświetlenia.
				</p>
			{/each}
		</div>
	{/if}
</section>

<Dialog.Root bind:open={dialogOpen}>
	<Dialog.Content class="max-h-[90vh] overflow-y-auto bg-background sm:max-w-3xl">
		<Dialog.Header>
			<Dialog.Title
				>{editingId === null
					? 'Dodaj notatkę interwencji'
					: 'Edytuj notatkę interwencji'}</Dialog.Title
			>
		</Dialog.Header>
		<form class="grid gap-4" onsubmit={saveNote}>
			<div class="grid gap-4 sm:grid-cols-2">
				<div class="grid gap-2">
					<Label for="intervention-time">Godzina *</Label>
					<Input id="intervention-time" type="time" bind:value={form.event_time} required />
					<label class="flex items-center gap-2 text-xs text-muted-foreground">
						<input
							type="checkbox"
							bind:checked={form.different_day}
							class="size-3.5 accent-primary"
						/>
						Zdarzenie miało miejsce innego dnia
					</label>
					{#if form.different_day}
						<div class="grid gap-1.5 pt-1">
							<Label for="intervention-date">Data zdarzenia *</Label>
							<Input id="intervention-date" type="date" bind:value={form.event_date} required />
						</div>
					{/if}
				</div>
				<div class="grid gap-2 sm:self-start">
					<Label for="intervention-place">Miejsce *</Label>
					<Input
						id="intervention-place"
						bind:value={form.place}
						required
						maxlength={200}
						placeholder="Gdzie wystąpiło zdarzenie?"
					/>
				</div>
				<div class="grid gap-2">
					<Label for="intervention-type">Typ notatki *</Label>
					<Input
						id="intervention-type"
						bind:value={form.note_type}
						required
						maxlength={100}
						placeholder="Kłótnia, zakłócanie porządku, itp."
					/>
				</div>
				<div class="grid gap-2">
					<Label for="intervention-badges">ID badge osób powiązanych</Label>
					<Input
						id="intervention-badges"
						bind:value={form.badge_ids}
						placeholder="Rozdziel ID przecinkami"
					/>
				</div>
			</div>
			<div class="grid gap-2">
				<Label for="intervention-description">Opis *</Label>
				<textarea
					id="intervention-description"
					bind:value={form.description}
					required
					rows="4"
					placeholder="Krótki opis zdarzenia..."
					class="min-h-24 rounded-xl border border-input bg-input/30 px-3 py-2 text-sm focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
				></textarea>
			</div>
			<div class="grid gap-2">
				<Label for="intervention-actions">Podjęte działania</Label>
				<textarea
					id="intervention-actions"
					bind:value={form.actions_taken}
					rows="3"
					class="min-h-20 rounded-xl border border-input bg-input/30 px-3 py-2 text-sm focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
				></textarea>
			</div>
			<fieldset class="grid gap-3 rounded-lg border p-4 sm:grid-cols-2">
				<legend class="px-1 text-sm font-medium">Wezwano na miejsce</legend>
				<label class="flex items-center gap-2 text-sm">
					<input
						type="checkbox"
						bind:checked={form.summoned_medical}
						class="size-4 accent-primary"
					/>
					Zespół medyczny
				</label>
				<label class="flex items-center gap-2 text-sm">
					<input
						type="checkbox"
						bind:checked={form.summoned_police}
						class="size-4 accent-primary"
					/>
					Policja
				</label>
				<label class="flex items-center gap-2 text-sm">
					<input
						type="checkbox"
						bind:checked={form.summoned_organization}
						class="size-4 accent-primary"
					/>
					Organizator
				</label>
			</fieldset>
			<label class="flex items-center gap-2 text-sm">
				<input type="checkbox" bind:checked={form.confidential} class="size-4 accent-primary" />
				<b>Poufna</b> (na razie widoczna dla wszystkich)
			</label>
			<div class="grid gap-2">
				<Label for="intervention-additional">Dodatkowe notatki</Label>
				<textarea
					id="intervention-additional"
					bind:value={form.additional_notes}
					rows="3"
					class="min-h-20 rounded-xl border border-input bg-input/30 px-3 py-2 text-sm focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
				></textarea>
			</div>
			{#if error}
				<p class="text-sm text-destructive" role="alert">{error}</p>
			{/if}
			<Dialog.Footer>
				<Button type="button" variant="outline" onclick={() => (dialogOpen = false)}>Anuluj</Button>
				<Button type="submit" disabled={saving}>
					{saving ? 'Zapisywanie…' : 'Zapisz notatkę'}
				</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>

<style>
	details:not([open]) > summary :global(.badge-group-arrow) {
		transform: rotate(-90deg);
	}
</style>

<Dialog.Root bind:open={detailsDialogOpen}>
	<Dialog.Content class="max-h-[90vh] overflow-y-auto bg-background p-4 sm:max-w-2xl sm:p-6">
		{#if selectedNote}
			<Dialog.Title class="sr-only">Szczegóły interwencji</Dialog.Title>
			<div class="py-2">
				{@render noteDetails(selectedNote)}
			</div>
		{/if}
	</Dialog.Content>
</Dialog.Root>
