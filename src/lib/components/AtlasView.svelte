<script lang="ts">
	import { onMount } from 'svelte';
	import { toast } from '@ui-sdk/svelte/toast';
	import { getUIState } from '$lib/state/ui.svelte.js';
	import { createSampleUniverseSnapshot } from '$lib/data/sample-universe.js';
	import type { AppNode, NodeCategory, UniverseSummary } from '$lib/state/types.js';

	const ui = getUIState();

	const CATEGORIES: Array<'All' | NodeCategory> = [
		'All',
		'Character',
		'Location',
		'Collective',
		'Event',
		'Phenomenon',
		'Concept',
		'Artifact',
		'Unknown'
	];

	let selectedCategory = $state<'All' | NodeCategory>('All');
	let savedUniverses = $state<UniverseSummary[]>([]);
	let loadingUniverses = $state(false);

	const filteredNodes = $derived(
		selectedCategory === 'All'
			? ui.nodes
			: ui.nodes.filter((node) => node.category === selectedCategory)
	);

	onMount(async () => {
		if (ui.dbStatus !== 'connected') return;
		loadingUniverses = true;
		try {
			const res = await fetch('/api/universe');
			if (res.ok) {
				const data = await res.json();
				if (Array.isArray(data.universes)) {
					savedUniverses = data.universes;
				}
			}
		} catch {
			savedUniverses = [];
		} finally {
			loadingUniverses = false;
		}
	});

	async function loadSavedUniverse(universeId: string) {
		try {
			const res = await fetch(`/api/universe/${encodeURIComponent(universeId)}`);
			if (!res.ok) throw new Error('Unable to load universe');
			const snapshot = await res.json();
			ui.loadUniverseSnapshot(snapshot, { isLocalSession: false });
			toast.success(`Loaded ${snapshot.universe.name}`);
		} catch {
			toast.error('Failed to load universe');
		}
	}

	function inspectEntity(node: AppNode) {
		ui.selectNode(node);
		ui.setSection('chronicles');
		ui.setMobilePane('codex');
	}
</script>

<div class="h-full w-full overflow-y-auto bg-linen px-6 py-8 md:px-12 pb-24 md:pb-12">
	<div class="max-w-6xl mx-auto space-y-8">
		<header class="flex flex-wrap items-end justify-between gap-4 border-b border-stone-300 pb-5">
			<div>
				<span class="font-sans text-[10px] uppercase tracking-[0.22em] font-bold text-burnt-peach">
					Atlas Directory
				</span>
				<h1 class="font-heading text-2xl md:text-3xl font-bold text-stone-900 mt-1">
					{ui.universe?.name ?? 'World Atlas'}
				</h1>
			</div>
			<div class="flex items-center gap-2">
				<button
					type="button"
					onclick={() => (ui.forgeDialogOpen = true)}
					class="px-4 py-2 bg-burnt-peach text-linen font-sans text-xs font-bold uppercase tracking-wider hover:opacity-90"
				>
					Forge Entity
				</button>
				<button
					type="button"
					onclick={() => (ui.exportDialogOpen = true)}
					class="px-4 py-2 border border-stone-300 bg-stone-50 text-stone-800 font-sans text-xs font-bold uppercase tracking-wider hover:border-burnt-peach"
				>
					Export Bible
				</button>
			</div>
		</header>

		<div class="flex flex-wrap gap-1.5">
			{#each CATEGORIES as category (category)}
				{@const count =
					category === 'All'
						? ui.nodes.length
						: ui.nodes.filter((n) => n.category === category).length}
				{#if category === 'All' || count > 0}
					<button
						type="button"
						onclick={() => (selectedCategory = category)}
						class="px-3 py-1.5 font-sans text-xs font-bold uppercase tracking-wider border transition-colors {selectedCategory ===
						category
							? 'bg-burnt-peach text-linen border-burnt-peach'
							: 'bg-stone-50 text-stone-700 border-stone-300 hover:bg-stone-200'}"
					>
						{category} ({count})
					</button>
				{/if}
			{/each}
		</div>

		{#if filteredNodes.length === 0}
			<div class="bg-stone-50 border border-stone-300 p-8 text-center">
				<p class="font-sans text-sm text-stone-600">No entities in this category yet.</p>
			</div>
		{:else}
			<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
				{#each filteredNodes as node (node.id)}
					{@const linkCount = ui.edges.filter(
						(e) => e.source === node.id || e.target === node.id
					).length}
					<button
						type="button"
						onclick={() => inspectEntity(node)}
						class="text-left bg-stone-50 border border-stone-300 p-5 hover:border-burnt-peach transition-colors flex flex-col justify-between gap-3"
					>
						<div>
							<div class="flex items-center justify-between gap-2">
								<span
									class="font-sans text-[10px] uppercase tracking-wider font-bold text-burnt-peach"
								>
									{node.category}
								</span>
								<span class="font-mono text-[10px] text-stone-500">
									{linkCount}
									{linkCount === 1 ? 'link' : 'links'}
								</span>
							</div>
							<h2 class="font-heading text-lg font-bold text-stone-900 mt-1">
								{node.name}
							</h2>
							<p class="font-sans text-xs text-stone-600 mt-2 line-clamp-3 leading-relaxed">
								{node.description}
							</p>
						</div>
						<span class="font-sans text-[10px] uppercase tracking-widest font-bold text-stone-500">
							Open in Codex ->
						</span>
					</button>
				{/each}
			</div>
		{/if}

		<section class="pt-6 border-t border-stone-300 space-y-4">
			<div class="flex items-center justify-between">
				<h2 class="font-heading text-lg font-bold text-stone-900">Switch Universe</h2>
				<button
					type="button"
					onclick={() => {
						ui.loadUniverseSnapshot(createSampleUniverseSnapshot(), { isLocalSession: true });
						toast.info('Loaded Sample World');
					}}
					class="text-xs font-sans font-bold uppercase tracking-wider text-burnt-peach hover:underline"
				>
					Load Sample World
				</button>
			</div>

			{#if loadingUniverses}
				<p class="font-sans text-xs text-stone-500">Loading saved universes...</p>
			{:else if savedUniverses.length === 0}
				<p class="font-sans text-xs text-stone-600">
					{ui.dbStatus === 'connected'
						? 'No persisted universes found in SurrealDB yet.'
						: 'SurrealDB is disconnected. Running in instant Sample World session mode.'}
				</p>
			{:else}
				<div class="grid grid-cols-1 md:grid-cols-2 gap-3">
					{#each savedUniverses as item (item.id)}
						<button
							type="button"
							onclick={() => loadSavedUniverse(item.id)}
							class="text-left p-4 bg-white border border-stone-300 hover:border-burnt-peach transition-colors"
						>
							<div class="flex items-center justify-between gap-2">
								<strong class="font-heading text-sm text-stone-900">{item.name}</strong>
								<span class="font-mono text-[10px] text-stone-500">
									{item.nodeCount} nodes · {item.edgeCount} links
								</span>
							</div>
							<p class="font-sans text-xs text-stone-600 mt-1 line-clamp-2">{item.premise}</p>
						</button>
					{/each}
				</div>
			{/if}
		</section>
	</div>
</div>
