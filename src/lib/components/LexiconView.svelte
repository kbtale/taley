<script lang="ts">
	import { getUIState } from '$lib/state/ui.svelte.js';
	import type { AppNode, NodeCategory } from '$lib/state/types.js';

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

	let query = $state('');
	let category = $state<'All' | NodeCategory>('All');
	let remoteNodes = $state<AppNode[] | null>(null);
	let isSearching = $state(false);

	$effect(() => {
		const trimmed = query.trim();
		const activeCat = category;
		if (!ui.universe || ui.isLocalSession) {
			remoteNodes = null;
			return;
		}
		if (!trimmed && activeCat === 'All') {
			remoteNodes = null;
			return;
		}

		const controller = new AbortController();
		const uid = ui.universe.id;
		isSearching = true;
		const timer = setTimeout(async () => {
			try {
				const queryParts: string[] = [];
				if (trimmed) queryParts.push(`q=${encodeURIComponent(trimmed)}`);
				if (activeCat !== 'All') queryParts.push(`category=${encodeURIComponent(activeCat)}`);
				const res = await fetch(
					`/api/universe/${encodeURIComponent(uid)}/search?${queryParts.join('&')}`,
					{ signal: controller.signal }
				);
				if (res.ok) {
					const data = await res.json();
					if (Array.isArray(data.nodes)) {
						remoteNodes = data.nodes;
					}
				}
			} catch {
				remoteNodes = null;
			} finally {
				isSearching = false;
			}
		}, 180);

		return () => {
			clearTimeout(timer);
			controller.abort();
		};
	});

	const results = $derived.by(() => {
		if (remoteNodes !== null) return remoteNodes;
		const q = query.trim().toLowerCase();
		return ui.nodes.filter((node) => {
			if (category !== 'All' && node.category !== category) return false;
			if (!q) return true;
			const bio = typeof node.payload?.biography === 'string' ? node.payload.biography : '';
			const pDesc = typeof node.payload?.description === 'string' ? node.payload.description : '';
			const attrs = Array.isArray(node.payload?.dynamic_attributes)
				? node.payload.dynamic_attributes.join(' ')
				: '';
			return (
				node.name.toLowerCase().includes(q) ||
				node.description.toLowerCase().includes(q) ||
				bio.toLowerCase().includes(q) ||
				pDesc.toLowerCase().includes(q) ||
				attrs.toLowerCase().includes(q)
			);
		});
	});

	const topAttributes = $derived.by(() => {
		const counts: Record<string, number> = {};
		for (const node of ui.nodes) {
			const attrs = node.payload?.dynamic_attributes;
			if (!Array.isArray(attrs)) continue;
			for (const tag of attrs) {
				if (typeof tag === 'string' && tag.trim()) {
					counts[tag] = (counts[tag] ?? 0) + 1;
				}
			}
		}
		return Object.entries(counts)
			.sort((a, b) => b[1] - a[1])
			.slice(0, 14)
			.map(([tag]) => tag);
	});

	function openResult(node: AppNode) {
		ui.selectNode(node);
		ui.setSection('chronicles');
		ui.setMobilePane('codex');
	}
</script>

<div class="h-full w-full overflow-y-auto bg-linen px-6 py-8 md:px-12 pb-24 md:pb-12">
	<div class="max-w-5xl mx-auto space-y-6">
		<header class="border-b border-stone-300 pb-5">
			<span class="font-sans text-[10px] uppercase tracking-[0.22em] font-bold text-burnt-peach">
				Lexicon & Full-Text Index
			</span>
			<h1 class="font-heading text-2xl md:text-3xl font-bold text-stone-900 mt-1">
				Search {ui.universe?.name ?? 'Lore'}
			</h1>
		</header>

		<div class="flex flex-col sm:flex-row gap-3">
			<div
				class="flex-1 flex items-center bg-white border border-stone-300 px-3 focus-within:border-burnt-peach"
			>
				<span class="i-lucide-search text-stone-400 text-base mr-2"></span>
				<input
					type="search"
					bind:value={query}
					placeholder="Search names, biographies, descriptions, or #attributes..."
					aria-label="Search lexicon"
					class="w-full py-2.5 text-sm font-sans text-stone-900 bg-transparent border-none outline-none"
				/>
			</div>
			<select
				bind:value={category}
				aria-label="Filter by category"
				class="bg-white border border-stone-300 px-3 py-2.5 text-sm font-sans text-stone-900"
			>
				{#each CATEGORIES as cat (cat)}
					<option value={cat}>{cat}</option>
				{/each}
			</select>
		</div>

		{#if topAttributes.length > 0}
			<div class="flex flex-wrap items-center gap-1.5">
				<span class="font-sans text-[10px] uppercase tracking-wider font-bold text-stone-500 mr-1">
					Traits:
				</span>
				{#each topAttributes as tag (tag)}
					<button
						type="button"
						onclick={() => (query = tag)}
						class="px-2.5 py-1 text-xs font-sans bg-stone-50 border border-stone-300 text-stone-700 hover:border-burnt-peach hover:text-burnt-peach transition-colors"
					>
						#{tag}
					</button>
				{/each}
			</div>
		{/if}

		<div class="space-y-3">
			<p class="font-sans text-xs text-stone-500 uppercase tracking-wider font-bold">
				{isSearching ? 'Searching index...' : `${results.length} matching entities`}
			</p>

			{#if results.length === 0}
				<div class="bg-stone-50 border border-stone-300 p-8 text-center">
					<p class="font-sans text-sm text-stone-600">
						No entities matched "{query}". Try a broader term or clear the category filter.
					</p>
				</div>
			{:else}
				<div class="divide-y divide-stone-200 border border-stone-300 bg-stone-50">
					{#each results as node (node.id)}
						<button
							type="button"
							onclick={() => openResult(node)}
							class="w-full p-4 text-left hover:bg-white transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2"
						>
							<div class="min-w-0">
								<div class="flex items-center gap-2">
									<span class="font-heading font-bold text-base text-stone-900">{node.name}</span>
									<span
										class="px-2 py-0.5 bg-stone-200 text-stone-700 font-sans text-[10px] uppercase font-bold"
									>
										{node.category}
									</span>
								</div>
								<p class="font-sans text-xs text-stone-600 mt-1 line-clamp-2">
									{node.description}
								</p>
							</div>
							<span
								class="font-sans text-[10px] uppercase tracking-widest font-bold text-burnt-peach shrink-0"
							>
								Inspect ->
							</span>
						</button>
					{/each}
				</div>
			{/if}
		</div>
	</div>
</div>
