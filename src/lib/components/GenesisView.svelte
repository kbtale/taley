<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { toast } from '@ui-sdk/svelte/toast';
	import { getUIState } from '$lib/state/ui.svelte.js';
	import { computeInitialLayout } from '$lib/layout/graph-layout.js';
	import { createSampleUniverseSnapshot } from '$lib/data/sample-universe.js';
	import type { UniverseSummary } from '$lib/state/types.js';

	const ui = getUIState();

	let seedPrompt = $state('');
	let complexity = $state<'low' | 'medium' | 'high'>('medium');
	let textareaRef = $state<HTMLTextAreaElement | null>(null);
	let generationStatus = $state('');
	let generationError = $state<string | null>(null);
	let statusTimer = $state<ReturnType<typeof setInterval> | null>(null);
	let isGenerating = $state(false);
	let savedUniverses = $state<UniverseSummary[]>([]);
	let loadingSaved = $state(false);

	const statusSequence = [
		'Connecting to synthesis engine...',
		'Drafting universe constraints...',
		'Building entities and relations...',
		'Persisting graph state...'
	] as const;

	onMount(async () => {
		textareaRef?.focus();
		if (ui.dbStatus !== 'connected') return;
		loadingSaved = true;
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
			loadingSaved = false;
		}
	});

	function startStatusSequence() {
		let i = 0;
		generationStatus = statusSequence[i] ?? 'Initializing...';
		if (statusTimer) {
			clearInterval(statusTimer);
		}
		statusTimer = setInterval(() => {
			i = (i + 1) % statusSequence.length;
			generationStatus = statusSequence[i] ?? generationStatus;
		}, 1600);
	}

	function stopStatusSequence() {
		if (statusTimer) {
			clearInterval(statusTimer);
			statusTimer = null;
		}
	}

	onDestroy(() => {
		stopStatusSequence();
	});

	function exploreSampleWorld() {
		const snapshot = createSampleUniverseSnapshot();
		ui.loadUniverseSnapshot(snapshot, { isLocalSession: true });
		toast.success('Opened Salt & Glass Archipelago');
	}

	async function openSavedUniverse(universeId: string) {
		try {
			const res = await fetch(`/api/universe/${encodeURIComponent(universeId)}`);
			if (!res.ok) throw new Error('Could not open universe');
			const snapshot = await res.json();
			ui.loadUniverseSnapshot(snapshot, { isLocalSession: false });
			toast.success(`Opened ${snapshot.universe.name}`);
		} catch {
			toast.error('Failed to open saved universe');
		}
	}

	async function createUniverse() {
		if (!seedPrompt.trim() || isGenerating) return;

		isGenerating = true;
		generationError = null;
		startStatusSequence();

		try {
			const response = await fetch('/api/universe/seed', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					premise: seedPrompt,
					complexity
				})
			});

			if (!response.ok) {
				const payload = await response.json().catch(() => ({}));
				const message =
					typeof payload.message === 'string'
						? payload.message
						: typeof payload.error === 'string'
							? payload.error
							: 'Universe synthesis failed.';
				throw new Error(message);
			}

			const data = await response.json();
			const { universe, nodes, edges } = data;
			const fallbackLayout = computeInitialLayout(nodes);

			ui.resetUniverse();
			ui.setUniverse({
				id: data.universeId,
				name: universe.name,
				premise: universe.seed_premise,
				constraints: universe.constraints || []
			});

			nodes.forEach((node: import('../schemas/node.js').Node) => {
				const logicalCategory: import('$lib/state/types.js').NodeCategory = (() => {
					switch (node.category) {
						case 'Character':
						case 'Location':
						case 'Artifact':
						case 'Event':
						case 'Collective':
						case 'Concept':
						case 'Phenomenon':
						case 'Unknown':
							return node.category;
						default:
							return 'Unknown';
					}
				})();

				ui.addNode({
					id: node.id,
					name: node.name,
					description: node.description,
					category: logicalCategory,
					payload: node.payload,
					position: data.positions?.[node.id] ?? fallbackLayout.get(node.id) ?? { x: 0, y: 0 }
				});
			});

			edges.forEach((edge: import('../schemas/edge.js').Edge) => {
				ui.addEdge({
					id: crypto.randomUUID(),
					source: edge.source,
					target: edge.target,
					visual_nature: edge.visual_nature ?? 'Neutral',
					relational_context: edge.relational_context ?? 'Related'
				});
			});

			ui.addEvent({
				id: crypto.randomUUID(),
				type: 'mutation',
				name: 'Genesis',
				message: `Universe "${universe.name}" generated successfully.`,
				timestamp: Date.now()
			});
			toast.success(`Created ${universe.name}`);
		} catch (err: unknown) {
			console.error('Generation Error:', err);
			generationError =
				err instanceof Error ? err.message : 'Failed to generate universe. Please retry.';
		} finally {
			isGenerating = false;
			stopStatusSequence();
		}
	}

	function setTry(text: string) {
		seedPrompt = text;
		textareaRef?.focus();
	}
</script>

<section class="h-full w-full overflow-y-auto px-5 py-10 md:px-16">
	<div class="w-full max-w-3xl mx-auto flex flex-col items-center relative z-10 space-y-8">
		<div class="text-center space-y-3">
			<div
				class="inline-flex items-center gap-2 px-3 py-1 bg-stone-100 border border-stone-300 text-[10px] font-sans uppercase tracking-widest font-bold text-stone-700"
			>
				<span
					class="w-2 h-2 rounded-full {ui.dbStatus === 'connected'
						? 'bg-muted-teal'
						: 'bg-sunlit-clay'}"
				></span>
				<span>
					{ui.dbStatus === 'connected' ? 'SurrealDB Connected' : 'Sample World Mode Ready'}
				</span>
			</div>
			<h1 class="font-heading text-3xl md:text-4xl font-bold tracking-tight text-stone-900">
				What do you want to create?
			</h1>
			<p class="font-sans text-sm text-stone-600 max-w-xl mx-auto">
				Seed a living storyboard graph of locations, factions, artifacts, and psychologically
				grounded characters.
			</p>
		</div>

		<div class="w-full">
			<div class="relative group">
				<div
					class="w-full bg-stone-50 border border-stone-300 flex items-end shadow-sm duration-200 transition-all focus-within:border-burnt-peach focus-within:ring-1 focus-within:ring-burnt-peach/20"
				>
					<textarea
						bind:value={seedPrompt}
						bind:this={textareaRef}
						class="appearance-none flex-1 bg-transparent p-4 text-base font-sans resize-none border-none outline-none focus:ring-0 text-stone-900 placeholder-stone-400"
						style="scrollbar-width: thin; scrollbar-color: #d7c3b2 transparent;"
						placeholder="Describe the world you want to create..."
						rows="4"
						disabled={isGenerating}></textarea>

					<div class="p-2">
						<button
							type="button"
							onclick={createUniverse}
							class="w-10 h-10 flex items-center justify-center bg-burnt-peach text-linen hover:opacity-90 transition-opacity disabled:opacity-25"
							disabled={!seedPrompt.trim() || isGenerating}
							aria-label="Create Universe"
						>
							<span class="i-lucide-arrow-up text-lg"></span>
						</button>
					</div>
				</div>

				{#if isGenerating}
					<div class="pt-4 text-center">
						<p class="font-sans text-xs uppercase tracking-widest text-stone-600">
							{generationStatus}
						</p>
					</div>
				{/if}

				{#if generationError}
					<div class="pt-4 text-center">
						<p class="font-sans text-sm text-red-700" role="alert">{generationError}</p>
						<button
							type="button"
							onclick={createUniverse}
							class="mt-2 px-3 py-1.5 text-xs uppercase tracking-wider border border-stone-300 text-stone-700 hover:bg-stone-100"
							disabled={isGenerating || !seedPrompt.trim()}
						>
							Try Again
						</button>
					</div>
				{/if}

				<div class="flex flex-wrap justify-center gap-3 pt-4">
					<span class="font-sans text-[10px] uppercase tracking-wider text-stone-500 self-center">
						Try:
					</span>
					<button
						type="button"
						onclick={() => setTry('A hard sci-fi orbital colony rationed by solar mirrors')}
						class="font-sans italic text-xs text-stone-600 hover:text-burnt-peach transition-colors"
					>
						"A hard sci-fi orbital colony..."
					</button>
					<button
						type="button"
						onclick={() => setTry('A low-fantasy island nation ruled by cartographer guilds')}
						class="font-sans italic text-xs text-stone-600 hover:text-burnt-peach transition-colors"
					>
						"A low-fantasy island nation..."
					</button>
					<button
						type="button"
						onclick={() => setTry('A dystopian underwater city lit by bioluminescent algae')}
						class="font-sans italic text-xs text-stone-600 hover:text-burnt-peach transition-colors"
					>
						"A dystopian underwater city..."
					</button>
				</div>
			</div>

			<div class="flex flex-col sm:flex-row items-center justify-between gap-4 pt-6">
				<div class="flex flex-col items-center sm:items-start">
					<span class="font-sans text-[10px] uppercase tracking-widest text-stone-600 font-bold">
						Complexity
					</span>
					<div class="flex items-center p-1 bg-stone-100 border border-stone-300 mt-1">
						<button
							type="button"
							onclick={() => (complexity = 'low')}
							class="px-5 py-1.5 font-sans text-[10px] uppercase tracking-widest transition-colors {complexity ===
							'low'
								? 'bg-burnt-peach text-linen font-bold'
								: 'text-stone-600 hover:bg-stone-200'}"
							disabled={isGenerating}
						>
							Low
						</button>
						<button
							type="button"
							onclick={() => (complexity = 'medium')}
							class="px-5 py-1.5 font-sans text-[10px] uppercase tracking-widest transition-colors {complexity ===
							'medium'
								? 'bg-burnt-peach text-linen font-bold'
								: 'text-stone-600 hover:bg-stone-200'}"
							disabled={isGenerating}
						>
							Medium
						</button>
						<button
							type="button"
							onclick={() => (complexity = 'high')}
							class="px-5 py-1.5 font-sans text-[10px] uppercase tracking-widest transition-colors {complexity ===
							'high'
								? 'bg-burnt-peach text-linen font-bold'
								: 'text-stone-600 hover:bg-stone-200'}"
							disabled={isGenerating}
						>
							High
						</button>
					</div>
				</div>

				<button
					type="button"
					onclick={exploreSampleWorld}
					class="px-5 py-3 bg-stone-900 text-linen font-heading font-bold text-xs uppercase tracking-widest hover:bg-burnt-peach transition-colors inline-flex items-center gap-2 shadow-sm"
				>
					<span class="i-lucide-compass text-base"></span>
					Explore Sample World
				</button>
			</div>
		</div>

		{#if loadingSaved || savedUniverses.length > 0}
			<div class="w-full pt-4 border-t border-stone-300/70 space-y-3">
				<h2 class="font-sans text-[10px] uppercase tracking-[0.2em] font-bold text-stone-500">
					Recent Universes
				</h2>
				{#if loadingSaved}
					<p class="font-sans text-xs text-stone-500">Loading saved worlds...</p>
				{:else}
					<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
						{#each savedUniverses as item (item.id)}
							<button
								type="button"
								onclick={() => openSavedUniverse(item.id)}
								class="text-left p-4 bg-stone-50 border border-stone-300 hover:border-burnt-peach transition-colors"
							>
								<div class="flex items-center justify-between gap-2">
									<span class="font-heading font-bold text-sm text-stone-900 truncate">
										{item.name}
									</span>
									<span class="font-mono text-[10px] text-stone-500 shrink-0">
										{item.nodeCount} nodes
									</span>
								</div>
								<p class="font-sans text-xs text-stone-600 mt-1 line-clamp-2">{item.premise}</p>
							</button>
						{/each}
					</div>
				{/if}
			</div>
		{/if}
	</div>
</section>
