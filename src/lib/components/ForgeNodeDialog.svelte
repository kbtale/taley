<script lang="ts">
	import {
		Dialog,
		DialogBackdrop,
		DialogClose,
		DialogContent,
		DialogDescription,
		DialogTitle
	} from '@ui-sdk/svelte/dialog';
	import { toast } from '@ui-sdk/svelte/toast';
	import { getUIState } from '$lib/state/ui.svelte.js';
	import type { AppNode, NodeCategory, VisualNature } from '$lib/state/types.js';
	import MentionTextarea from './MentionTextarea.svelte';

	const ui = getUIState();

	const CATEGORIES: NodeCategory[] = [
		'Character',
		'Location',
		'Collective',
		'Event',
		'Phenomenon',
		'Concept',
		'Artifact'
	];

	const VISUAL_NATURES: VisualNature[] = [
		'Positive',
		'Negative',
		'Hierarchical',
		'Neutral',
		'Belonging'
	];

	let name = $state('');
	let category = $state<NodeCategory>('Location');
	let description = $state('');
	let attributes = $state('');
	let connectTargetId = $state('');
	let connectNature = $state<VisualNature>('Neutral');
	let connectContext = $state('');
	let isSubmitting = $state(false);
	let errorMessage = $state<string | null>(null);

	function resetForm() {
		name = '';
		category = 'Location';
		description = '';
		attributes = '';
		connectTargetId = '';
		connectNature = 'Neutral';
		connectContext = '';
		errorMessage = null;
	}

	async function handleForge() {
		if (!ui.universe || isSubmitting) return;
		const cleanName = name.trim();
		if (!cleanName) {
			errorMessage = 'Please enter a name for this entity.';
			return;
		}

		isSubmitting = true;
		errorMessage = null;
		const parsedAttrs = attributes
			.split(',')
			.map((tag) => tag.trim())
			.filter(Boolean);

		const position = {
			x: 360 + ((ui.nodes.length * 140) % 680),
			y: 240 + Math.floor(ui.nodes.length / 5) * 180
		};

		const payload =
			category === 'Character'
				? {
						identity: { name: cleanName, age: 30, species: 'Human', gender: 'Unspecified' },
						appearance: { description: '', clothing: '', modifications: 'None' },
						psychology: {
							mbti: 'INTJ',
							enneagram: '5w6',
							big5: {
								openness: 60,
								conscientiousness: 60,
								extraversion: 50,
								agreeableness: 55,
								neuroticism: 45
							},
							moral_alignment: 'True Neutral'
						},
						biography: description.trim(),
						dynamic_attributes: parsedAttrs
					}
				: {
						description: description.trim(),
						dynamic_attributes: parsedAttrs
					};

		try {
			let createdNode: AppNode;

			if (!ui.isLocalSession) {
				const res = await fetch(`/api/universe/${encodeURIComponent(ui.universe.id)}/nodes`, {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						name: cleanName,
						category,
						description: description.trim(),
						position,
						payload
					})
				});
				const data = await res.json().catch(() => ({}));
				if (!res.ok || !data.node) {
					throw new Error(typeof data.error === 'string' ? data.error : 'Failed to forge entity');
				}
				createdNode = data.node;
				ui.addNode(createdNode);
				if (Array.isArray(data.syncedEdges)) {
					for (const edge of data.syncedEdges) {
						ui.addEdge(edge);
					}
				}
			} else {
				createdNode = {
					id: `node:${category.toLowerCase()}-${crypto.randomUUID().slice(0, 8)}`,
					name: cleanName,
					category,
					description: description.trim(),
					position,
					payload
				};
				ui.addNode(createdNode);
			}

			if (connectTargetId) {
				const ctx = connectContext.trim() || 'Linked at creation';
				if (!ui.isLocalSession) {
					const edgeRes = await fetch(`/api/universe/${encodeURIComponent(ui.universe.id)}/edges`, {
						method: 'POST',
						headers: { 'Content-Type': 'application/json' },
						body: JSON.stringify({
							source: createdNode.id,
							target: connectTargetId,
							visual_nature: connectNature,
							relational_context: ctx
						})
					});
					const edgeData = await edgeRes.json().catch(() => ({}));
					if (edgeRes.ok && edgeData.edge) {
						ui.addEdge(edgeData.edge);
					}
				} else {
					ui.addEdge({
						id: `edge:${crypto.randomUUID()}`,
						source: createdNode.id,
						target: connectTargetId,
						visual_nature: connectNature,
						relational_context: ctx
					});
				}
			}

			ui.addEvent({
				id: crypto.randomUUID(),
				type: 'node_added',
				name: 'Entity Forged',
				message: `Added ${createdNode.name} (${createdNode.category}) to ${ui.universe.name}.`,
				timestamp: Date.now()
			});
			ui.selectNode(createdNode);
			ui.setSection('chronicles');
			ui.forgeDialogOpen = false;
			resetForm();
			toast.success(`Forged ${createdNode.name}`);
		} catch (error) {
			errorMessage = error instanceof Error ? error.message : 'Failed to create entity';
		} finally {
			isSubmitting = false;
		}
	}
</script>

<Dialog bind:open={ui.forgeDialogOpen}>
	<DialogBackdrop class="fixed inset-0 bg-stone-900/45 backdrop-blur-[2px] z-[80]" />
	<DialogContent
		class="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[calc(100vw-2rem)] max-w-lg max-h-[88vh] overflow-y-auto bg-linen border border-stone-300 shadow-2xl p-6 z-[90]"
	>
		<div class="flex items-start justify-between gap-4 border-b border-stone-300/70 pb-4">
			<div>
				<DialogTitle class="font-heading text-xl font-bold text-stone-900">
					Forge New Entity
				</DialogTitle>
				<DialogDescription class="font-sans text-xs text-stone-600 mt-1">
					Add a character, location, faction, event, or artifact to {ui.universe?.name ??
						'your world'}.
				</DialogDescription>
			</div>
			<DialogClose
				aria-label="Close forge dialog"
				class="p-1.5 text-stone-500 hover:text-stone-900 hover:bg-stone-200 transition-colors"
			>
				<span class="i-lucide-x text-base"></span>
			</DialogClose>
		</div>

		<form
			class="mt-5 space-y-4"
			onsubmit={(e) => {
				e.preventDefault();
				handleForge();
			}}
		>
			{#if errorMessage}
				<p
					class="p-2.5 bg-red-50 border border-red-200 text-xs font-sans text-red-700"
					role="alert"
				>
					{errorMessage}
				</p>
			{/if}

			<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
				<div class="space-y-1">
					<label
						for="forge-name"
						class="block font-sans text-[10px] uppercase tracking-widest font-bold text-stone-600"
					>
						Entity Name
					</label>
					<input
						id="forge-name"
						type="text"
						bind:value={name}
						placeholder="e.g. Coral Lighthouse"
						required
						class="w-full bg-white border border-stone-300 px-3 py-2 text-sm font-sans text-stone-900"
					/>
				</div>

				<div class="space-y-1">
					<label
						for="forge-category"
						class="block font-sans text-[10px] uppercase tracking-widest font-bold text-stone-600"
					>
						Category
					</label>
					<select
						id="forge-category"
						bind:value={category}
						class="w-full bg-white border border-stone-300 px-3 py-2 text-sm font-sans text-stone-900"
					>
						{#each CATEGORIES as cat (cat)}
							<option value={cat}>{cat}</option>
						{/each}
					</select>
				</div>
			</div>

			<div class="space-y-1">
				<label
					for="forge-desc"
					class="block font-sans text-[10px] uppercase tracking-widest font-bold text-stone-600"
				>
					Description (type @ to mention existing entities)
				</label>
				<MentionTextarea
					id="forge-desc"
					bind:value={description}
					nodes={ui.nodes}
					rows={3}
					placeholder="Describe its role in the world..."
				/>
			</div>

			<div class="space-y-1">
				<label
					for="forge-attrs"
					class="block font-sans text-[10px] uppercase tracking-widest font-bold text-stone-600"
				>
					Attributes (comma-separated)
				</label>
				<input
					id="forge-attrs"
					type="text"
					bind:value={attributes}
					placeholder="e.g. coastal, beacon, ancient"
					class="w-full bg-white border border-stone-300 px-3 py-2 text-xs font-sans text-stone-900"
				/>
			</div>

			{#if ui.nodes.length > 0}
				<div class="bg-stone-100/80 border border-stone-200 p-3.5 space-y-2.5">
					<span
						class="block font-sans text-[10px] uppercase tracking-widest font-bold text-stone-600"
					>
						Initial Connection (Optional)
					</span>
					<select
						bind:value={connectTargetId}
						aria-label="Connect to entity"
						class="w-full bg-white border border-stone-300 px-2.5 py-1.5 text-xs font-sans text-stone-900"
					>
						<option value="">None</option>
						{#each ui.nodes as existing (existing.id)}
							<option value={existing.id}>{existing.name} ({existing.category})</option>
						{/each}
					</select>
					{#if connectTargetId}
						<div class="grid grid-cols-2 gap-2">
							<select
								bind:value={connectNature}
								aria-label="Connection nature"
								class="bg-white border border-stone-300 px-2.5 py-1.5 text-xs font-sans text-stone-900"
							>
								{#each VISUAL_NATURES as nature (nature)}
									<option value={nature}>{nature}</option>
								{/each}
							</select>
							<input
								type="text"
								bind:value={connectContext}
								placeholder="Relationship context"
								aria-label="Connection context"
								class="bg-white border border-stone-300 px-2.5 py-1.5 text-xs font-sans text-stone-900"
							/>
						</div>
					{/if}
				</div>
			{/if}

			<div class="flex justify-end gap-2 pt-2">
				<DialogClose
					class="px-4 py-2 border border-stone-300 bg-white text-stone-700 font-sans text-xs font-bold uppercase tracking-wider hover:bg-stone-100"
				>
					Cancel
				</DialogClose>
				<button
					type="submit"
					disabled={isSubmitting || !name.trim()}
					class="px-5 py-2 bg-burnt-peach text-linen font-sans text-xs font-bold uppercase tracking-widest hover:opacity-90 disabled:opacity-40"
				>
					{isSubmitting ? 'Forging...' : 'Forge Entity'}
				</button>
			</div>
		</form>
	</DialogContent>
</Dialog>
