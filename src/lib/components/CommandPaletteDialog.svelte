<script lang="ts">
	import {
		Dialog,
		DialogBackdrop,
		DialogClose,
		DialogContent,
		DialogDescription,
		DialogTitle
	} from '@ui-sdk/svelte/dialog';
	import { getUIState } from '$lib/state/ui.svelte.js';
	import { createSampleUniverseSnapshot } from '$lib/data/sample-universe.js';
	import type { AppNode } from '$lib/state/types.js';

	const ui = getUIState();

	let query = $state('');
	let remoteResults = $state<AppNode[] | null>(null);
	let activeIndex = $state(0);

	$effect(() => {
		const handleGlobalShortcut = (event: KeyboardEvent) => {
			if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
				event.preventDefault();
				ui.commandPaletteOpen = !ui.commandPaletteOpen;
			}
		};
		window.addEventListener('keydown', handleGlobalShortcut);
		return () => window.removeEventListener('keydown', handleGlobalShortcut);
	});

	$effect(() => {
		if (!ui.commandPaletteOpen) {
			query = '';
			remoteResults = null;
			activeIndex = 0;
			return;
		}

		const trimmed = query.trim();
		if (!ui.universe || ui.isLocalSession || trimmed.length === 0) {
			remoteResults = null;
			return;
		}

		const controller = new AbortController();
		const uid = ui.universe.id;
		const timer = setTimeout(async () => {
			try {
				const res = await fetch(
					`/api/universe/${encodeURIComponent(uid)}/search?q=${encodeURIComponent(trimmed)}`,
					{ signal: controller.signal }
				);
				if (res.ok) {
					const data = await res.json();
					if (Array.isArray(data.nodes)) {
						remoteResults = data.nodes;
					}
				}
			} catch {
				remoteResults = null;
			}
		}, 160);

		return () => {
			clearTimeout(timer);
			controller.abort();
		};
	});

	const matchingNodes = $derived.by(() => {
		if (remoteResults !== null) return remoteResults.slice(0, 8);
		const q = query.trim().toLowerCase();
		if (!q) return ui.nodes.slice(0, 6);
		return ui.nodes
			.filter((node) => {
				const attrs = Array.isArray(node.payload?.dynamic_attributes)
					? node.payload.dynamic_attributes.join(' ')
					: '';
				const bio = typeof node.payload?.biography === 'string' ? node.payload.biography : '';
				return (
					node.name.toLowerCase().includes(q) ||
					node.category.toLowerCase().includes(q) ||
					node.description.toLowerCase().includes(q) ||
					bio.toLowerCase().includes(q) ||
					attrs.toLowerCase().includes(q)
				);
			})
			.slice(0, 8);
	});

	function openNode(node: AppNode) {
		ui.selectNode(node);
		ui.setSection('chronicles');
		ui.setMobilePane('codex');
		ui.commandPaletteOpen = false;
	}

	function handleInputKeydown(event: KeyboardEvent) {
		if (matchingNodes.length === 0) return;
		if (event.key === 'ArrowDown') {
			event.preventDefault();
			activeIndex = (activeIndex + 1) % matchingNodes.length;
		} else if (event.key === 'ArrowUp') {
			event.preventDefault();
			activeIndex = (activeIndex - 1 + matchingNodes.length) % matchingNodes.length;
		} else if (event.key === 'Enter') {
			event.preventDefault();
			const picked = matchingNodes[activeIndex];
			if (picked) openNode(picked);
		}
	}
</script>

<Dialog bind:open={ui.commandPaletteOpen}>
	<DialogBackdrop class="fixed inset-0 bg-stone-900/45 backdrop-blur-[2px] z-[80]" />
	<DialogContent
		class="fixed left-1/2 top-20 -translate-x-1/2 w-[calc(100vw-2rem)] max-w-xl bg-linen border border-stone-300 shadow-2xl overflow-hidden z-[90]"
	>
		<div class="sr-only">
			<DialogTitle>Command Palette</DialogTitle>
			<DialogDescription>Search entities and run quick studio commands.</DialogDescription>
		</div>

		<div class="flex items-center gap-2 px-4 py-3 border-b border-stone-300 bg-stone-50">
			<span class="i-lucide-search text-stone-500 text-base"></span>
			<input
				type="text"
				bind:value={query}
				onkeydown={handleInputKeydown}
				placeholder="Search entities, biographies, or attributes..."
				aria-label="Search universe entities"
				class="flex-1 bg-transparent text-sm font-sans text-stone-900 placeholder-stone-400 outline-none border-none"
			/>
			<DialogClose
				aria-label="Close command palette"
				class="px-2 py-0.5 text-[10px] font-mono uppercase bg-stone-200 text-stone-600"
			>
				Esc
			</DialogClose>
		</div>

		<div class="max-h-80 overflow-y-auto p-3 space-y-4">
			{#if ui.universe}
				<div class="space-y-1">
					<span
						class="px-2 font-sans text-[10px] uppercase tracking-widest font-bold text-stone-500"
					>
						Entities ({matchingNodes.length})
					</span>
					{#if matchingNodes.length === 0}
						<p class="px-2 py-3 text-xs font-sans text-stone-500 italic">
							No matching entities in {ui.universe.name}.
						</p>
					{:else}
						{#each matchingNodes as node, index (node.id)}
							<button
								type="button"
								onclick={() => openNode(node)}
								class="w-full px-3 py-2 text-left flex items-center justify-between gap-3 transition-colors {index ===
								activeIndex
									? 'bg-burnt-peach text-linen'
									: 'hover:bg-stone-200/70 text-stone-900'}"
							>
								<div class="min-w-0">
									<span class="block font-heading font-bold text-xs truncate">{node.name}</span>
									<span
										class="block font-sans text-[11px] truncate {index === activeIndex
											? 'text-linen/85'
											: 'text-stone-600'}"
									>
										{node.description}
									</span>
								</div>
								<span
									class="text-[10px] font-sans uppercase font-bold shrink-0 {index === activeIndex
										? 'text-linen'
										: 'text-stone-500'}"
								>
									{node.category}
								</span>
							</button>
						{/each}
					{/if}
				</div>
			{/if}

			<div class="space-y-1 border-t border-stone-200 pt-3">
				<span class="px-2 font-sans text-[10px] uppercase tracking-widest font-bold text-stone-500">
					Quick Actions
				</span>
				{#if ui.universe}
					<button
						type="button"
						onclick={() => {
							ui.commandPaletteOpen = false;
							ui.forgeDialogOpen = true;
						}}
						class="w-full px-3 py-2 text-left flex items-center gap-2.5 text-xs font-sans text-stone-800 hover:bg-stone-200/70"
					>
						<span class="i-lucide-plus-circle text-burnt-peach"></span>
						Forge New Entity
					</button>
					<button
						type="button"
						onclick={() => {
							ui.commandPaletteOpen = false;
							ui.exportDialogOpen = true;
						}}
						class="w-full px-3 py-2 text-left flex items-center gap-2.5 text-xs font-sans text-stone-800 hover:bg-stone-200/70"
					>
						<span class="i-lucide-download text-muted-teal"></span>
						Export World Bible (Markdown / Obsidian)
					</button>
				{:else}
					<button
						type="button"
						onclick={() => {
							ui.loadUniverseSnapshot(createSampleUniverseSnapshot(), { isLocalSession: true });
							ui.commandPaletteOpen = false;
						}}
						class="w-full px-3 py-2 text-left flex items-center gap-2.5 text-xs font-sans text-stone-800 hover:bg-stone-200/70"
					>
						<span class="i-lucide-compass text-burnt-peach"></span>
						Explore Sample World (Salt & Glass Archipelago)
					</button>
				{/if}
			</div>
		</div>
	</DialogContent>
</Dialog>
