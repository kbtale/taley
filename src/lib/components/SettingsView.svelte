<script lang="ts">
	import { toast } from '@ui-sdk/svelte/toast';
	import { getUIState } from '$lib/state/ui.svelte.js';

	const ui = getUIState();

	let draftName = $state('');
	let draftPremise = $state('');
	let draftConstraints = $state('');
	let isSaving = $state(false);
	let confirmDelete = $state(false);
	let isDeleting = $state(false);

	$effect(() => {
		if (ui.universe) {
			draftName = ui.universe.name;
			draftPremise = ui.universe.premise;
			draftConstraints = ui.universe.constraints.join('\n');
		}
	});

	async function saveSettings() {
		if (!ui.universe || isSaving) return;
		const cleanName = draftName.trim();
		const cleanPremise = draftPremise.trim();
		const cleanConstraints = draftConstraints
			.split(/\r?\n/)
			.map((line) => line.trim())
			.filter(Boolean);

		if (!cleanName || cleanPremise.length < 3) {
			toast.error('Universe name and premise are required.');
			return;
		}

		isSaving = true;
		try {
			if (!ui.isLocalSession) {
				const res = await fetch(`/api/universe/${encodeURIComponent(ui.universe.id)}`, {
					method: 'PATCH',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						name: cleanName,
						seed_premise: cleanPremise,
						constraints: cleanConstraints
					})
				});
				if (!res.ok) throw new Error('Failed to save universe settings');
			}
			ui.updateUniverseMeta({
				name: cleanName,
				premise: cleanPremise,
				constraints: cleanConstraints
			});
			toast.success('Universe settings updated');
		} catch (error) {
			toast.error(error instanceof Error ? error.message : 'Save failed');
		} finally {
			isSaving = false;
		}
	}

	async function deleteCurrentUniverse() {
		if (!ui.universe || isDeleting) return;
		isDeleting = true;
		try {
			if (!ui.isLocalSession) {
				const res = await fetch(`/api/universe/${encodeURIComponent(ui.universe.id)}`, {
					method: 'DELETE'
				});
				if (!res.ok) throw new Error('Failed to delete universe');
			}
			const deletedName = ui.universe.name;
			ui.resetUniverse();
			toast.info(`Removed ${deletedName}`);
		} catch (error) {
			toast.error(error instanceof Error ? error.message : 'Delete failed');
		} finally {
			isDeleting = false;
			confirmDelete = false;
		}
	}
</script>

<div class="h-full w-full overflow-y-auto bg-linen px-6 py-8 md:px-12 pb-24 md:pb-12">
	<div class="max-w-3xl mx-auto space-y-8">
		<header
			class="border-b border-stone-300 pb-5 flex flex-wrap items-center justify-between gap-3"
		>
			<div>
				<span class="font-sans text-[10px] uppercase tracking-[0.22em] font-bold text-burnt-peach">
					Universe Settings
				</span>
				<h1 class="font-heading text-2xl md:text-3xl font-bold text-stone-900 mt-1">
					{ui.universe?.name ?? 'Settings'}
				</h1>
			</div>
			<span
				class="px-3 py-1 text-[10px] font-sans uppercase tracking-wider font-bold border {ui.dbStatus ===
				'connected'
					? 'bg-muted-teal/20 border-muted-teal text-stone-900'
					: 'bg-sunlit-clay/20 border-sunlit-clay text-stone-900'}"
			>
				{ui.dbStatus === 'connected' ? 'SurrealDB Connected' : 'Local Session Mode'}
			</span>
		</header>

		{#if ui.universe}
			<form
				class="bg-stone-50 border border-stone-300 p-6 space-y-5"
				onsubmit={(e) => {
					e.preventDefault();
					saveSettings();
				}}
			>
				<div class="space-y-1">
					<label
						for="settings-name"
						class="block font-sans text-[10px] uppercase tracking-widest font-bold text-stone-600"
					>
						Universe Name
					</label>
					<input
						id="settings-name"
						type="text"
						bind:value={draftName}
						class="w-full bg-white border border-stone-300 px-3 py-2 text-sm font-sans text-stone-900"
					/>
				</div>

				<div class="space-y-1">
					<label
						for="settings-premise"
						class="block font-sans text-[10px] uppercase tracking-widest font-bold text-stone-600"
					>
						Seed Premise
					</label>
					<textarea
						id="settings-premise"
						bind:value={draftPremise}
						rows="4"
						class="w-full bg-white border border-stone-300 px-3 py-2 text-sm font-sans text-stone-900"
					></textarea>
				</div>

				<div class="space-y-1">
					<label
						for="settings-constraints"
						class="block font-sans text-[10px] uppercase tracking-widest font-bold text-stone-600"
					>
						World Constraints (one per line)
					</label>
					<textarea
						id="settings-constraints"
						bind:value={draftConstraints}
						rows="4"
						class="w-full bg-white border border-stone-300 px-3 py-2 text-xs font-sans text-stone-900"
					></textarea>
				</div>

				<div class="flex flex-wrap items-center gap-3 pt-2">
					<button
						type="submit"
						disabled={isSaving}
						class="px-5 py-2.5 bg-burnt-peach text-linen font-sans text-xs font-bold uppercase tracking-widest hover:opacity-90 disabled:opacity-40"
					>
						{isSaving ? 'Saving...' : 'Save Universe'}
					</button>
					<button
						type="button"
						onclick={() => (ui.exportDialogOpen = true)}
						class="px-5 py-2.5 border border-stone-300 bg-white text-stone-800 font-sans text-xs font-bold uppercase tracking-wider hover:border-burnt-peach"
					>
						Export World Bible
					</button>
				</div>
			</form>

			<section class="bg-stone-50 border border-red-200 p-6 space-y-3">
				<h2 class="font-heading text-base font-bold text-red-900">Danger Zone</h2>
				<p class="font-sans text-xs text-stone-600">
					Deleting this universe removes its entities, connections, and chronicle history.
				</p>
				{#if confirmDelete}
					<div class="flex items-center gap-2">
						<button
							type="button"
							onclick={deleteCurrentUniverse}
							disabled={isDeleting}
							class="px-4 py-2 bg-red-700 text-linen font-sans text-xs font-bold uppercase tracking-wider"
						>
							{isDeleting ? 'Deleting...' : 'Confirm Delete Universe'}
						</button>
						<button
							type="button"
							onclick={() => (confirmDelete = false)}
							class="px-4 py-2 border border-stone-300 bg-white text-stone-700 font-sans text-xs font-bold uppercase tracking-wider"
						>
							Cancel
						</button>
					</div>
				{:else}
					<button
						type="button"
						onclick={() => (confirmDelete = true)}
						class="px-4 py-2 border border-red-300 text-red-800 font-sans text-xs font-bold uppercase tracking-wider hover:bg-red-50"
					>
						Delete Universe
					</button>
				{/if}
			</section>
		{/if}
	</div>
</div>
