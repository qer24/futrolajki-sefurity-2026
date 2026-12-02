<script lang="ts">
	import LoginForm from '#lib/components/LoginForm.svelte';
	import Shield from "@lucide/svelte/icons/shield";
</script>

<div class="mx-auto flex min-h-svh w-full max-w-md flex-col justify-center px-6 py-12">
	<div class="mb-8 space-y-2 text-center flex flex-col justify-center items-center">
		<Shield class="size-16" />
		<span class="text-2xl font-bold">SecOps</span>
	</div>
	<LoginForm mode="register" />
</div>
