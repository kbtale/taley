<script lang="ts">
	import Button from './ui/Button.svelte';
	import { getUIState } from '$lib/state/ui.svelte.js';
	import type { WorkspaceSection } from '$lib/state/types.js';

	const ui = getUIState();

	const NAV_ITEMS: Array<{ id: WorkspaceSection; label: string }> = [
		{ id: 'chronicles', label: 'Chronicles' },
		{ id: 'atlas', label: 'Atlas' },
		{ id: 'lexicon', label: 'Lexicon' },
		{ id: 'settings', label: 'Settings' }
	];

	function goToGenesis() {
		ui.setView('genesis');
	}

	function selectSection(section: WorkspaceSection) {
		if (!ui.universe) return;
		ui.setView('architect');
		ui.setSection(section);
	}
</script>

<header
	class="fixed top-0 left-0 w-full z-50 flex justify-between items-center px-4 md:px-8 h-16 bg-linen border-b border-stone-300"
>
	<div class="flex items-center gap-6 md:gap-8 min-w-0">
		<button
			type="button"
			onclick={goToGenesis}
			class="text-2xl font-black text-burnt-peach uppercase font-heading tracking-tight bg-transparent border-0 cursor-pointer p-0 shrink-0"
			aria-label="Go to Genesis"
		>
			Taley
		</button>

		{#if ui.universe && ui.currentView === 'architect'}
			<nav class="hidden md:flex gap-6" aria-label="Primary studio navigation">
				{#each NAV_ITEMS as item (item.id)}
					{@const active = ui.activeSection === item.id}
					<button
						type="button"
						onclick={() => selectSection(item.id)}
						class="font-heading font-bold tracking-tight text-xs pb-1 transition-colors duration-150 {active
							? 'text-burnt-peach border-b-2 border-burnt-peach'
							: 'text-stone-600 hover:text-burnt-peach'}"
						aria-current={active ? 'page' : undefined}
					>
						{item.label}
					</button>
				{/each}
			</nav>
		{/if}
	</div>

	<div class="flex items-center gap-2 md:gap-3 shrink-0">
		<button
			type="button"
			onclick={() => (ui.commandPaletteOpen = true)}
			class="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 bg-stone-50 border border-stone-300 text-stone-600 hover:border-burnt-peach hover:text-stone-900 transition-colors text-xs font-sans"
			aria-label="Open command search"
		>
			<span class="i-lucide-search text-sm"></span>
			<span>Search</span>
			<kbd class="px-1.5 py-0.25 text-[10px] font-mono bg-stone-200 text-stone-600">Ctrl K</kbd>
		</button>

		{#if ui.universe}
			<button
				type="button"
				onclick={() => (ui.exportDialogOpen = true)}
				class="p-2 text-stone-600 hover:text-burnt-peach hover:bg-stone-200/60 transition-colors"
				aria-label="Export World Bible"
				title="Export World Bible"
			>
				<span class="i-lucide-download text-base"></span>
			</button>

			<Button variant="primary" size="sm" onclick={() => (ui.forgeDialogOpen = true)}>
				Forge Node
			</Button>
		{/if}
	</div>
</header>
