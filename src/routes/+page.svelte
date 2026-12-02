<script lang="ts">
	import { getUIState } from '$lib/state/ui.svelte.js';
	import GenesisView from '$lib/components/GenesisView.svelte';
	import SidePanel from '$lib/components/SidePanel.svelte';
	import GraphCanvas from '$lib/components/GraphCanvas.svelte';
	import InspectionPanel from '$lib/components/InspectionPanel.svelte';
	import MutationOverlay from '$lib/components/MutationOverlay.svelte';
	import DiffSidebar from '$lib/components/DiffSidebar.svelte';
	import AtlasView from '$lib/components/AtlasView.svelte';
	import LexiconView from '$lib/components/LexiconView.svelte';
	import SettingsView from '$lib/components/SettingsView.svelte';

	const ui = getUIState();
</script>

{#if ui.currentView === 'genesis'}
	<GenesisView />
{:else if ui.currentView === 'architect'}
	{#if ui.activeSection === 'atlas'}
		<AtlasView />
	{:else if ui.activeSection === 'lexicon'}
		<LexiconView />
	{:else if ui.activeSection === 'settings'}
		<SettingsView />
	{:else}
		<div class="flex h-full w-full overflow-hidden bg-linen pb-16 md:pb-0">
			<div class="h-full w-full md:w-auto {ui.mobilePane === 'feed' ? 'flex' : 'hidden md:flex'}">
				<SidePanel />
			</div>

			<div class="flex-1 h-full min-w-0 {ui.mobilePane === 'graph' ? 'flex' : 'hidden md:flex'}">
				<GraphCanvas />
			</div>

			{#if ui.mobilePane === 'search'}
				<div class="flex-1 h-full md:hidden">
					<LexiconView />
				</div>
			{/if}

			{#if ui.mutationState === 'reviewing'}
				<DiffSidebar />
			{:else}
				<div
					class="h-full w-full md:w-auto {ui.mobilePane === 'codex' ? 'flex' : 'hidden md:flex'}"
				>
					<InspectionPanel />
				</div>
			{/if}

			<MutationOverlay />
		</div>
	{/if}
{/if}
