<script lang="ts">
	import { Toast, ToastDescription, ToastRegion, ToastTitle } from '@ui-sdk/svelte/toast';
	import favicon from '$lib/assets/favicon.svg';
	import 'virtual:uno.css';
	import '../app.css';
	import TopAppBar from '$lib/components/TopAppBar.svelte';
	import BottomNavBar from '$lib/components/BottomNavBar.svelte';
	import ForgeNodeDialog from '$lib/components/ForgeNodeDialog.svelte';
	import CommandPaletteDialog from '$lib/components/CommandPaletteDialog.svelte';
	import ExportBibleDialog from '$lib/components/ExportBibleDialog.svelte';
	import { initUIState } from '$lib/state/ui.svelte.js';

	let { children, data } = $props();

	const ui = initUIState();

	$effect(() => {
		ui.setDbStatus(data?.dbStatus ?? 'disconnected');
	});
</script>

<svelte:head>
	<title>Taley - Worldbuilding Studio</title>
	<link rel="icon" href={favicon} />
</svelte:head>

<div class="h-screen w-screen overflow-hidden bg-linen text-stone-900 font-sans flex flex-col">
	<TopAppBar />

	<main class="flex-1 overflow-hidden pt-16">
		{@render children()}
	</main>

	<BottomNavBar />
	<ForgeNodeDialog />
	<CommandPaletteDialog />
	<ExportBibleDialog />

	<ToastRegion
		class="fixed bottom-20 md:bottom-6 right-4 z-[100] flex flex-col gap-2 w-80 max-w-[calc(100vw-2rem)]"
	>
		<Toast
			class="bg-stone-900 text-linen border border-stone-700 px-4 py-3 shadow-lg flex flex-col gap-0.5"
		>
			<ToastTitle class="font-heading text-xs font-bold uppercase tracking-wider text-linen" />
			<ToastDescription class="font-sans text-xs text-stone-300" />
		</Toast>
	</ToastRegion>
</div>

<style>
	:global(body) {
		margin: 0;
		padding: 0;
		overflow: hidden;
	}

	:global(*) {
		box-sizing: border-box;
	}
</style>
