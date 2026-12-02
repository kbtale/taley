<script lang="ts">
	import { getUIState } from '$lib/state/ui.svelte.js';
	import { fade, fly } from 'svelte/transition';

	const ui = getUIState();

	let isCommitting = $state(false);
	let commitError = $state<string | null>(null);

	const isCalculating = $derived(ui.mutationState === 'calculating');
	const isReviewing = $derived(ui.mutationState === 'reviewing');
	const mutation = $derived(ui.pendingMutation);
	const acceptedCount = $derived(
		mutation ? mutation.diffs.filter((diff) => diff.accepted).length : 0
	);

	async function handleCommit() {
		if (!mutation || !ui.universe || isCommitting) return;
		commitError = null;

		if (ui.isLocalSession) {
			ui.commitMutation();
			return;
		}

		isCommitting = true;
		try {
			const response = await fetch(
				`/api/universe/${encodeURIComponent(ui.universe.id)}/mutate/commit`,
				{
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						description: mutation.description,
						summary: mutation.summary,
						diffs: mutation.diffs,
						nodesToCreate: (mutation.nodesToCreate ?? []).map((node) => ({
							id: node.id,
							name: node.name,
							category: node.category,
							description: node.description
						})),
						edgesToCreate: (mutation.edgesToCreate ?? []).map((edge) => ({
							source: edge.source,
							target: edge.target,
							visual_nature: edge.visual_nature ?? 'Neutral',
							relational_context: edge.relational_context ?? 'Mutated connection'
						})),
						nodeIdsToDelete: mutation.nodeIdsToDelete ?? []
					})
				}
			);

			if (!response.ok) {
				const payload = await response.json().catch(() => ({}));
				throw new Error(typeof payload.error === 'string' ? payload.error : 'Commit failed');
			}

			ui.commitMutation();
		} catch (error) {
			commitError = error instanceof Error ? error.message : 'Failed to persist mutation';
		} finally {
			isCommitting = false;
		}
	}
</script>

{#if ui.mutationState !== 'idle'}
	<div
		class="fixed top-20 left-1/2 -translate-x-1/2 z-[60] flex flex-col items-center"
		transition:fly={{ y: -32, duration: 240 }}
	>
		<div
			class="bg-burnt-peach text-linen px-6 py-3 shadow-[0_12px_40px_rgba(82,68,55,0.2)] flex items-center gap-4"
		>
			<span class="i-lucide-rotate-cw text-lg {isCalculating || isCommitting ? 'animate-spin' : ''}"
			></span>

			<div class="flex flex-col">
				<span class="font-heading font-bold text-base leading-tight uppercase tracking-tight">
					{isCalculating
						? 'Analyzing Impact'
						: isCommitting
							? 'Committing Changes'
							: 'Reviewing Changes'}
				</span>
				<span class="font-sans text-[10px] tracking-[0.18em] opacity-90 uppercase">
					{isCalculating
						? 'Tracing connected narrative ripples'
						: `${acceptedCount} accepted diff${acceptedCount === 1 ? '' : 's'}`}
				</span>
			</div>

			{#if isReviewing && mutation}
				<div class="h-8 w-[1px] bg-white/30 ml-2"></div>
				<div class="flex flex-col ml-2">
					<span class="font-heading font-black text-lg leading-tight">
						{mutation.affectedNodes.length}
					</span>
					<span class="font-sans text-[9px] uppercase tracking-widest leading-none">
						Affected
					</span>
				</div>
			{/if}
		</div>

		{#if commitError}
			<p class="mt-2 px-3 py-1 bg-red-800 text-linen text-xs font-sans" role="alert">
				{commitError}
			</p>
		{/if}
	</div>

	{#if isReviewing}
		<div
			class="fixed bottom-16 md:bottom-10 left-1/2 -translate-x-1/2 z-[60] flex gap-1 items-center"
			transition:fly={{ y: 32, duration: 240 }}
		>
			<button
				type="button"
				onclick={handleCommit}
				disabled={isCommitting}
				class="group relative bg-stone-900 text-linen px-8 md:px-10 py-3.5 font-heading font-black text-base uppercase tracking-widest overflow-hidden transition-all active:scale-95 shadow-2xl disabled:opacity-50"
			>
				<span class="relative z-10">{isCommitting ? 'Saving...' : 'Proceed'}</span>
				<div
					class="absolute inset-0 bg-muted-teal opacity-0 group-hover:opacity-20 transition-opacity"
				></div>
			</button>

			<button
				type="button"
				onclick={() => ui.abortMutation()}
				disabled={isCommitting}
				class="bg-stone-200 text-stone-700 px-8 md:px-10 py-3.5 font-heading font-bold text-base uppercase tracking-widest hover:bg-burnt-peach hover:text-white transition-colors active:scale-95 border-l border-stone-300 shadow-2xl disabled:opacity-50"
			>
				Abort
			</button>
		</div>

		<div
			class="fixed inset-0 bg-stone-900/10 backdrop-blur-[1px] z-30 pointer-events-none"
			transition:fade={{ duration: 200 }}
		></div>
	{/if}
{/if}
