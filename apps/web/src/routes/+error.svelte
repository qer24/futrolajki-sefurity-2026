<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
</script>

<main class="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-12 text-center">
	<p class="text-sm font-medium text-muted-foreground">{page.status}</p>
	<p class="max-w-md text-muted-foreground">
		{page.error?.message ?? 'Spróbuj ponownie później.'}
	</p>
	<a class="text-primary underline underline-offset-4" href={resolve('/duty')}>Wróć do dyżurów</a>
</main>
