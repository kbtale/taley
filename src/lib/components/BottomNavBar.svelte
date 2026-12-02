<script lang="ts">
	import { getUIState } from '$lib/state/ui.svelte.js';
	import type { MobilePane } from '$lib/state/types.js';

	const ui = getUIState();

	const ITEMS: Array<{ id: MobilePane; label: string; icon: string }> = [
		{ id: 'graph', label: 'Graph', icon: 'i-lucide-network' },
		{ id: 'feed', label: 'Feed', icon: 'i-lucide-scroll-text' },
		{ id: 'codex', label: 'Codex', icon: 'i-lucide-book-open' },
		{ id: 'search', label: 'Search', icon: 'i-lucide-search' }
	];

	function selectPane(pane: MobilePane) {
		ui.setSection('chronicles');
		ui.setMobilePane(pane);
	}
</script>

{#if ui.universe && ui.currentView === 'architect'}
	<nav
		aria-label="Mobile workspace navigation"
		class="fixed bottom-0 left-0 w-full md:hidden flex justify-around items-center h-16 px-2 bg-linen border-t border-stone-300 z-50"
	>
		{#each ITEMS as item (item.id)}
			{@const active = ui.activeSection === 'chronicles' && ui.mobilePane === item.id}
			<button
				type="button"
				onclick={() => selectPane(item.id)}
				aria-current={active ? 'page' : undefined}
				class="min-w-[56px] min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors {active
					? 'text-burnt-peach'
					: 'text-stone-600 hover:text-stone-900'}"
			>
				<span class="{item.icon} text-lg"></span>
				<span class="font-sans text-[10px] font-bold uppercase tracking-wider">{item.label}</span>
			</button>
		{/each}
	</nav>
{/if}
