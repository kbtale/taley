<script lang="ts">
	import type { AppNode } from '$lib/state/types.js';

	let {
		node,
		onclick,
		mutating = false,
		selected = false,
		connected = false,
		dimmed = false
	}: {
		node: AppNode;
		onclick: (node: AppNode) => void;
		mutating?: boolean;
		selected?: boolean;
		connected?: boolean;
		dimmed?: boolean;
	} = $props();
</script>

<button
	type="button"
	class="relative flex flex-col items-center cursor-pointer group bg-transparent select-none transition-opacity duration-200 {mutating
		? 'animate-pulse'
		: ''} {dimmed ? 'opacity-35' : 'opacity-100'}"
	onclick={() => onclick(node)}
>
	{#if mutating}
		<div
			class="absolute -top-6 left-1/2 -translate-x-1/2 flex items-center gap-1 bg-burnt-peach text-white px-2 py-0.5 rounded-full whitespace-nowrap z-20"
		>
			<span class="i-lucide-alert-triangle text-[8px]"></span>
			<span class="font-sans text-[8px] font-bold uppercase tracking-widest whitespace-nowrap">
				Changing
			</span>
		</div>
	{/if}
	<div
		class="w-12 h-12 rounded-full border-2 border-solid flex items-center justify-center transition-all duration-150 {selected
			? 'border-burnt-peach bg-burnt-peach ring-4 ring-burnt-peach/30 shadow-md scale-105'
			: mutating
				? 'border-burnt-peach bg-burnt-peach/15 shadow-[0_0_15px_rgba(241,119,82,0.35)]'
				: connected
					? 'border-burnt-peach bg-stone-50 ring-2 ring-sunlit-clay/50'
					: 'border-burnt-peach bg-stone-50 group-hover:bg-burnt-peach'}"
	>
		<span
			class="i-lucide-user text-lg transition-colors {selected
				? 'text-linen'
				: 'text-burnt-peach group-hover:text-linen'}"
		></span>
	</div>
	<div class="mt-2 text-center bg-linen/90 px-2 py-0.5 border border-stone-200/80 shadow-xs">
		<span class="block font-heading text-[11px] font-bold text-stone-900 whitespace-nowrap">
			{node.name}
		</span>
		<span class="block font-sans text-[9px] text-burnt-peach uppercase tracking-wider font-bold">
			Character
		</span>
	</div>
</button>
