<script lang="ts">
	import { getUIState } from '$lib/state/ui.svelte.js';

	const ui = getUIState();
	const mutation = $derived(ui.pendingMutation);
	const acceptedDiffCount = $derived(
		mutation ? mutation.diffs.filter((diff) => diff.accepted).length : 0
	);
	const affectedNodeCount = $derived(
		mutation
			? new Set(mutation.diffs.filter((diff) => diff.accepted).map((diff) => diff.nodeId)).size
			: 0
	);
	const createdEdgeCount = $derived(mutation?.edgesToCreate?.length ?? 0);
</script>

<aside
	class="fixed right-0 top-16 h-[calc(100vh-4rem)] w-full max-w-md md:w-96 bg-stone-50 border-l border-stone-200 flex flex-col overflow-hidden shadow-2xl z-40"
>
	<header class="p-6 border-b border-stone-300/40 bg-stone-100">
		<div class="flex items-center gap-2 mb-1.5">
			<span class="i-lucide-scroll text-burnt-peach text-sm"></span>
			<span class="font-heading font-bold text-burnt-peach uppercase tracking-widest text-[10px]">
				Proposed Ripple Effects
			</span>
		</div>
		<h2
			class="font-heading font-black text-xl text-stone-900 uppercase leading-tight tracking-tight"
		>
			World Changes
		</h2>
		<p class="font-sans text-xs text-stone-600 mt-1">
			Toggle individual diffs before committing to the storyboard.
		</p>
	</header>

	{#if mutation}
		<div
			class="flex-1 overflow-y-auto p-6 space-y-6"
			style="scrollbar-width: thin; scrollbar-color: #d7c3b2 transparent;"
		>
			<section class="space-y-2">
				<h3 class="font-sans text-[10px] uppercase tracking-[0.2em] text-stone-500 font-bold">
					Catalyst
				</h3>
				<p class="font-sans text-sm text-stone-800 leading-relaxed">
					{mutation.description}
				</p>
				{#if mutation.summary}
					<p class="font-sans text-xs text-stone-500 italic">{mutation.summary}</p>
				{/if}
			</section>

			<section class="space-y-4">
				<h3 class="font-sans text-[10px] uppercase tracking-[0.2em] text-stone-500 font-bold">
					Field Diffs ({acceptedDiffCount}/{mutation.diffs.length})
				</h3>

				{#if mutation.diffs.length === 0}
					<p class="font-sans text-xs text-stone-500 italic">
						No field updates proposed for this instruction.
					</p>
				{:else}
					<div class="space-y-5">
						{#each mutation.diffs as diff (diff.id)}
							<div
								class="border border-stone-200 bg-white p-4 space-y-3 transition-opacity {diff.accepted
									? 'opacity-100'
									: 'opacity-50'}"
							>
								<div class="flex items-start justify-between gap-2 border-b border-stone-100 pb-2">
									<div>
										<span class="font-heading font-bold text-xs uppercase text-stone-900 block">
											{diff.nodeName}
										</span>
										<span class="font-mono text-[10px] text-stone-500">
											{diff.field}
										</span>
									</div>
									<button
										type="button"
										onclick={() => ui.toggleMutationDiff(diff.id)}
										class="px-2 py-1 text-[10px] font-sans font-bold uppercase tracking-wider border transition-colors {diff.accepted
											? 'bg-muted-teal/20 border-muted-teal text-stone-900'
											: 'bg-stone-100 border-stone-300 text-stone-500'}"
									>
										{diff.accepted ? 'Accepted' : 'Skipped'}
									</button>
								</div>

								<div class="grid grid-cols-1 gap-2">
									<div class="space-y-1">
										<span class="font-sans text-[9px] uppercase text-stone-500 tracking-widest">
											Before
										</span>
										<div class="bg-stone-100 p-2 text-xs font-sans text-stone-600">
											{diff.oldValue || 'Empty'}
										</div>
									</div>
									<div class="space-y-1">
										<span class="font-sans text-[9px] uppercase text-stone-500 tracking-widest">
											After
										</span>
										<div class="bg-muted-teal/15 p-2 text-xs font-sans text-stone-900 font-medium">
											{diff.newValue}
										</div>
									</div>
								</div>
							</div>
						{/each}
					</div>
				{/if}
			</section>

			{#if (mutation.nodesToCreate?.length ?? 0) > 0}
				<section class="space-y-2">
					<h3 class="font-sans text-[10px] uppercase tracking-[0.2em] text-stone-500 font-bold">
						New Entities ({mutation.nodesToCreate?.length})
					</h3>
					<ul class="space-y-1.5">
						{#each mutation.nodesToCreate ?? [] as node (node.id)}
							<li class="text-xs font-sans text-stone-800 bg-white border border-stone-200 p-2">
								<strong class="font-heading">{node.name}</strong> ({node.category})
							</li>
						{/each}
					</ul>
				</section>
			{/if}
		</div>
	{/if}

	<footer class="p-4 border-t border-stone-200 bg-stone-100">
		<div
			class="flex justify-between items-center text-[10px] font-sans uppercase tracking-wider font-bold text-stone-700"
		>
			<span>{affectedNodeCount} Entities Affected</span>
			<span>{acceptedDiffCount} Diffs · {createdEdgeCount} Edges</span>
		</div>
	</footer>
</aside>
