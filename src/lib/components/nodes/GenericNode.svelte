<script lang="ts">
	import type { AppNode, NodeCategory } from '$lib/state/types.js';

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

	const categoryConfig: Record<
		Exclude<NodeCategory, 'Character'>,
		{ border: string; text: string; bg: string; icon: string; label: string; shape: string }
	> = {
		Location: {
			border: 'border-muted-teal',
			text: 'text-muted-teal',
			bg: 'bg-muted-teal',
			icon: 'i-lucide-map-pin',
			label: 'Location',
			shape: ''
		},
		Artifact: {
			border: 'border-sunlit-clay',
			text: 'text-sunlit-clay',
			bg: 'bg-sunlit-clay',
			icon: 'i-lucide-sparkles',
			label: 'Artifact',
			shape: 'rotate-45'
		},
		Event: {
			border: 'border-burnt-peach',
			text: 'text-burnt-peach',
			bg: 'bg-burnt-peach',
			icon: 'i-lucide-zap',
			label: 'Event',
			shape: ''
		},
		Collective: {
			border: 'border-blush-rose',
			text: 'text-blush-rose',
			bg: 'bg-blush-rose',
			icon: 'i-lucide-users',
			label: 'Collective',
			shape: ''
		},
		Concept: {
			border: 'border-stone-600',
			text: 'text-stone-700',
			bg: 'bg-stone-700',
			icon: 'i-lucide-lightbulb',
			label: 'Concept',
			shape: ''
		},
		Phenomenon: {
			border: 'border-muted-teal',
			text: 'text-muted-teal',
			bg: 'bg-muted-teal',
			icon: 'i-lucide-orbit',
			label: 'Phenomenon',
			shape: ''
		},
		Unknown: {
			border: 'border-stone-400',
			text: 'text-stone-500',
			bg: 'bg-stone-500',
			icon: 'i-lucide-circle-help',
			label: 'Unknown',
			shape: ''
		}
	};

	const config = $derived(
		categoryConfig[node.category as Exclude<NodeCategory, 'Character'>] || categoryConfig.Unknown
	);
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
		class="w-10 h-10 border-2 border-solid flex items-center justify-center transition-all duration-150 {config.shape} {selected
			? `${config.border} ${config.bg} ring-4 ring-burnt-peach/30 shadow-md scale-105`
			: mutating
				? 'border-burnt-peach bg-burnt-peach/15 shadow-[0_0_15px_rgba(241,119,82,0.35)]'
				: connected
					? `${config.border} bg-stone-50 ring-2 ring-sunlit-clay/50`
					: `${config.border} bg-stone-50 group-hover:bg-stone-100`}"
	>
		<span
			class="{config.icon} text-lg {config.shape === 'rotate-45' ? '-rotate-45' : ''} {selected
				? 'text-linen'
				: mutating
					? 'text-burnt-peach'
					: config.text}"
		></span>
	</div>
	<div class="mt-2.5 text-center bg-linen/90 px-2 py-0.5 border border-stone-200/80 shadow-xs">
		<span class="block font-heading text-[11px] font-bold text-stone-900 whitespace-nowrap">
			{node.name}
		</span>
		<span class="block font-sans text-[9px] uppercase tracking-wider font-bold {config.text}">
			{config.label}
		</span>
	</div>
</button>
