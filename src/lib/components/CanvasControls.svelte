<script lang="ts">
	let {
		zoom,
		showLabels,
		onzoomin,
		onzoomout,
		oncenter,
		onautolayout,
		ontogglelabels
	}: {
		zoom: number;
		showLabels: boolean;
		onzoomin: () => void;
		onzoomout: () => void;
		oncenter: () => void;
		onautolayout: () => void;
		ontogglelabels: () => void;
	} = $props();
</script>

<div
	class="absolute bottom-6 left-6 flex items-center gap-1 bg-stone-50/95 backdrop-blur p-1 border border-stone-300 shadow-sm z-20"
>
	<button
		type="button"
		onclick={onzoomin}
		class="w-9 h-9 flex items-center justify-center hover:bg-stone-200 transition-colors"
		aria-label="Zoom in"
		title="Zoom in"
	>
		<span class="i-lucide-zoom-in text-stone-700 text-base"></span>
	</button>
	<span class="px-1.5 font-mono text-[11px] text-stone-600 select-none min-w-[44px] text-center">
		{Math.round(zoom * 100)}%
	</span>
	<button
		type="button"
		onclick={onzoomout}
		class="w-9 h-9 flex items-center justify-center hover:bg-stone-200 transition-colors"
		aria-label="Zoom out"
		title="Zoom out"
	>
		<span class="i-lucide-zoom-out text-stone-700 text-base"></span>
	</button>
	<div class="w-px h-5 bg-stone-300 mx-0.5"></div>
	<button
		type="button"
		onclick={oncenter}
		class="w-9 h-9 flex items-center justify-center hover:bg-stone-200 transition-colors"
		aria-label="Fit and center view"
		title="Fit and center view"
	>
		<span class="i-lucide-locate text-stone-700 text-base"></span>
	</button>
	<button
		type="button"
		onclick={onautolayout}
		class="w-9 h-9 flex items-center justify-center hover:bg-stone-200 transition-colors"
		aria-label="Auto-arrange layout"
		title="Auto-arrange layout"
	>
		<span class="i-lucide-layout-grid text-stone-700 text-base"></span>
	</button>
	<button
		type="button"
		onclick={ontogglelabels}
		class="w-9 h-9 flex items-center justify-center transition-colors {showLabels
			? 'bg-burnt-peach text-linen'
			: 'hover:bg-stone-200 text-stone-700'}"
		aria-label="Toggle relationship labels"
		aria-pressed={showLabels}
		title="Toggle relationship labels"
	>
		<span class="i-lucide-tags text-base"></span>
	</button>
</div>
