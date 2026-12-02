<script lang="ts">
	import { getUIState } from '$lib/state/ui.svelte.js';

	const ui = getUIState();

	let command = $state('');
	let mutationMode = $state(true);
	let errorMessage = $state<string | null>(null);

	const universe = $derived(ui.universe);
	const events = $derived(ui.events);
	const isBusy = $derived(ui.mutationState === 'calculating');

	function getEventColor(type: string) {
		switch (type) {
			case 'node_added':
				return 'bg-muted-teal';
			case 'discovery':
				return 'bg-sunlit-clay';
			case 'mutation':
				return 'bg-burnt-peach';
			default:
				return 'bg-stone-400';
		}
	}

	async function runMutation(instruction: string) {
		if (!universe) return;
		errorMessage = null;
		ui.startMutation();

		try {
			const body: Record<string, unknown> = {
				instruction,
				focusNodeIds: ui.selectedNode ? [ui.selectedNode.id] : []
			};

			if (ui.isLocalSession) {
				body.localContext = {
					universe: {
						id: universe.id,
						name: universe.name,
						premise: universe.premise,
						constraints: universe.constraints
					},
					nodes: ui.nodes,
					edges: ui.edges
				};
			}

			const response = await fetch(`/api/universe/${encodeURIComponent(universe.id)}/mutate`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(body)
			});

			const payload = await response.json().catch(() => ({}));
			if (!response.ok || !payload.mutation) {
				throw new Error(
					typeof payload.error === 'string' ? payload.error : 'Failed to calculate ripple effects'
				);
			}

			ui.stageMutation(payload.mutation);
		} catch (error) {
			ui.abortMutation();
			errorMessage = error instanceof Error ? error.message : 'Mutation request failed';
		}
	}

	async function submitCommand() {
		const raw = command.trim();
		if (!raw || isBusy) return;
		errorMessage = null;

		const slashMatch = raw.match(/^\/(?:mutate|mutation)\s*(.*)$/i);
		if (slashMatch) {
			const instruction =
				slashMatch[1]?.trim() ||
				`Introduce a destabilizing shift around ${ui.selectedNode?.name ?? universe?.name ?? 'the world'}.`;
			command = '';
			await runMutation(instruction);
			return;
		}

		if (mutationMode) {
			command = '';
			await runMutation(raw);
			return;
		}

		ui.addEvent({
			id: crypto.randomUUID(),
			type: 'discovery',
			name: 'Chronicle Note',
			message: raw,
			timestamp: Date.now()
		});
		command = '';
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Enter' && !e.shiftKey) {
			e.preventDefault();
			submitCommand();
		}
	}
</script>

<aside
	class="w-full md:w-96 h-full flex flex-col bg-stone-50 border-r-1 border-solid border-t-0 border-b-0 border-l-0 border-stone-300 z-30"
>
	<header class="p-6 border-b border-stone-200/80">
		<div class="flex items-center justify-between gap-2">
			<h2
				class="font-heading text-base font-bold text-stone-900 uppercase tracking-[0.18em] truncate"
			>
				{universe?.name || 'Chronicle'}
			</h2>
			{#if ui.isLocalSession}
				<span
					class="px-2 py-0.5 text-[10px] font-sans font-bold uppercase tracking-wider bg-sunlit-clay/20 text-stone-800 border border-sunlit-clay/40 shrink-0"
				>
					Sample Mode
				</span>
			{/if}
		</div>
		{#if universe?.premise}
			<p class="mt-2 font-sans text-xs text-stone-600 line-clamp-2 leading-relaxed">
				{universe.premise}
			</p>
		{/if}
	</header>

	<section
		class="flex-1 overflow-y-auto px-6 py-6"
		style="scrollbar-width: thin; scrollbar-color: #d7c3b2 transparent;"
	>
		{#if events.length > 0}
			<div class="space-y-5 border-l border-stone-200 ml-2">
				{#each events as event (event.id)}
					<div class="relative pl-5 transition-all duration-300">
						<div class="absolute -left-[5px] top-1.5 w-2 h-2 {getEventColor(event.type)}"></div>
						<div class="flex items-center justify-between gap-2">
							<span
								class="font-sans text-[10px] uppercase tracking-widest font-bold text-stone-500"
							>
								{event.name}
							</span>
							<span class="font-sans text-[10px] text-stone-400">
								{new Date(event.timestamp).toLocaleTimeString([], {
									hour: '2-digit',
									minute: '2-digit'
								})}
							</span>
						</div>
						<p class="font-sans text-sm text-stone-800 leading-relaxed mt-1">
							{event.message}
						</p>
					</div>
				{/each}
			</div>
		{:else}
			<p class="font-sans text-xs text-stone-500 italic">
				No chronicle entries yet. Propose a world mutation or record a note below.
			</p>
		{/if}
	</section>

	<div class="p-5 border-t border-stone-200 bg-stone-100/60 space-y-2">
		<div class="flex items-center justify-between">
			<div class="inline-flex border border-stone-300 bg-stone-50 p-0.5">
				<button
					type="button"
					onclick={() => (mutationMode = true)}
					class="px-2.5 py-1 font-sans text-[10px] uppercase tracking-wider font-bold transition-colors {mutationMode
						? 'bg-burnt-peach text-linen'
						: 'text-stone-600 hover:text-stone-900'}"
				>
					Mutate
				</button>
				<button
					type="button"
					onclick={() => (mutationMode = false)}
					class="px-2.5 py-1 font-sans text-[10px] uppercase tracking-wider font-bold transition-colors {!mutationMode
						? 'bg-stone-800 text-linen'
						: 'text-stone-600 hover:text-stone-900'}"
				>
					Note
				</button>
			</div>
			{#if ui.selectedNode}
				<span class="font-sans text-[10px] text-stone-500 truncate max-w-[160px]">
					Focus: {ui.selectedNode.name}
				</span>
			{/if}
		</div>

		{#if errorMessage}
			<p class="font-sans text-xs text-red-700" role="alert">{errorMessage}</p>
		{/if}

		<div
			class="w-full bg-white border-1 border-solid border-stone-300 shadow-sm flex items-center focus-within:border-burnt-peach transition-colors"
		>
			<input
				type="text"
				bind:value={command}
				onkeydown={handleKeydown}
				disabled={isBusy}
				placeholder={mutationMode
					? 'Describe a world-shifting event or /mutate ...'
					: 'Log a chronicle note...'}
				class="appearance-none flex-1 bg-transparent p-3 text-sm font-sans border-none outline-none focus:ring-0 text-stone-900 placeholder-stone-400"
			/>
			<div class="p-1">
				<button
					type="button"
					onclick={submitCommand}
					class="w-8 h-8 flex items-center justify-center bg-burnt-peach text-linen hover:opacity-90 transition-opacity disabled:opacity-20"
					disabled={!command.trim() || isBusy}
					aria-label={mutationMode ? 'Propose Mutation' : 'Log Note'}
				>
					<span class="i-lucide-arrow-up text-base"></span>
				</button>
			</div>
		</div>
	</div>
</aside>
