<script lang="ts">
	import { getUIState } from '$lib/state/ui.svelte.js';
	import { parseTextWithMentions, syncLocalMentionEdges } from '$lib/mentions/mention-utils.js';
	import MentionTextarea from './MentionTextarea.svelte';
	import type { AppNode, NodeCategory, VisualNature } from '$lib/state/types.js';

	const ui = getUIState();

	const node = $derived(ui.selectedNode);
	const universe = $derived(ui.universe);

	const CATEGORIES: NodeCategory[] = [
		'Character',
		'Location',
		'Collective',
		'Event',
		'Phenomenon',
		'Concept',
		'Artifact',
		'Unknown'
	];

	const VISUAL_NATURES: VisualNature[] = [
		'Positive',
		'Negative',
		'Hierarchical',
		'Neutral',
		'Belonging'
	];

	const BIG5_KEYS = [
		['openness', 'Openness'],
		['conscientiousness', 'Conscientiousness'],
		['extraversion', 'Extraversion'],
		['agreeableness', 'Agreeableness'],
		['neuroticism', 'Neuroticism']
	] as const;

	let isCollapsed = $state(false);
	let isEditing = $state(false);
	let isSaving = $state(false);
	let confirmDelete = $state(false);
	let editorError = $state<string | null>(null);

	let draftName = $state('');
	let draftCategory = $state<NodeCategory>('Location');
	let draftDescription = $state('');
	let draftAttributes = $state('');
	let draftBio = $state('');
	let draftIdentityName = $state('');
	let draftAge = $state('30');
	let draftSpecies = $state('Human');
	let draftGender = $state('Unspecified');
	let draftAppearanceDesc = $state('');
	let draftClothing = $state('');
	let draftModifications = $state('');
	let draftMbti = $state('INTJ');
	let draftEnneagram = $state('5w6');
	let draftAlignment = $state('True Neutral');
	let draftBig5 = $state<Record<string, number>>({
		openness: 50,
		conscientiousness: 50,
		extraversion: 50,
		agreeableness: 50,
		neuroticism: 50
	});

	let newEdgeTarget = $state('');
	let newEdgeNature = $state<VisualNature>('Neutral');
	let newEdgeContext = $state('');

	interface CharacterPayloadShape {
		identity?: { name?: string; age?: string | number; species?: string; gender?: string };
		appearance?: { description?: string; clothing?: string; modifications?: string };
		psychology?: {
			mbti?: string;
			enneagram?: string;
			moral_alignment?: string;
			big5?: Record<string, number>;
		};
		biography?: string;
		description?: string;
		dynamic_attributes?: string[];
	}

	const payload = $derived((node?.payload ?? {}) as CharacterPayloadShape);

	const incidentEdges = $derived.by(() => {
		if (!node) return [];
		return ui.edges
			.filter((edge) => edge.source === node.id || edge.target === node.id)
			.map((edge) => {
				const isOutgoing = edge.source === node.id;
				const otherId = isOutgoing ? edge.target : edge.source;
				const otherNode = ui.nodes.find((candidate) => candidate.id === otherId);
				return {
					edge,
					isOutgoing,
					otherId,
					otherName: otherNode?.name ?? otherId,
					otherCategory: otherNode?.category ?? 'Unknown'
				};
			});
	});

	const linkableNodes = $derived(
		node ? ui.nodes.filter((candidate) => candidate.id !== node.id) : []
	);

	$effect(() => {
		if (node) {
			isEditing = false;
			confirmDelete = false;
			editorError = null;
			hydrateDraft(node);
		}
	});

	function hydrateDraft(current: AppNode) {
		const p = (current.payload ?? {}) as CharacterPayloadShape;
		draftName = current.name;
		draftCategory = current.category;
		draftDescription = current.description;
		draftAttributes = Array.isArray(p.dynamic_attributes) ? p.dynamic_attributes.join(', ') : '';
		draftBio = typeof p.biography === 'string' ? p.biography : '';
		draftIdentityName = p.identity?.name ?? current.name;
		draftAge = p.identity?.age !== undefined ? String(p.identity.age) : '30';
		draftSpecies = p.identity?.species ?? 'Human';
		draftGender = p.identity?.gender ?? 'Unspecified';
		draftAppearanceDesc = p.appearance?.description ?? '';
		draftClothing = p.appearance?.clothing ?? '';
		draftModifications = p.appearance?.modifications ?? '';
		draftMbti = p.psychology?.mbti ?? 'INTJ';
		draftEnneagram = p.psychology?.enneagram ?? '5w6';
		draftAlignment = p.psychology?.moral_alignment ?? 'True Neutral';
		draftBig5 = {
			openness: p.psychology?.big5?.openness ?? 50,
			conscientiousness: p.psychology?.big5?.conscientiousness ?? 50,
			extraversion: p.psychology?.big5?.extraversion ?? 50,
			agreeableness: p.psychology?.big5?.agreeableness ?? 50,
			neuroticism: p.psychology?.big5?.neuroticism ?? 50
		};
	}

	function toggleCollapse() {
		isCollapsed = !isCollapsed;
	}

	function closeSelection() {
		ui.selectNode(null);
	}

	function startEditing() {
		if (!node) return;
		hydrateDraft(node);
		isEditing = true;
		editorError = null;
	}

	function buildUpdatedPayload(): Record<string, unknown> {
		const attributes = draftAttributes
			.split(',')
			.map((tag) => tag.trim())
			.filter(Boolean);

		if (draftCategory === 'Character') {
			return {
				identity: {
					name: draftIdentityName.trim() || draftName.trim(),
					age: /^\d+$/.test(draftAge.trim()) ? Number(draftAge.trim()) : draftAge.trim(),
					species: draftSpecies.trim() || 'Human',
					gender: draftGender.trim() || 'Unspecified'
				},
				appearance: {
					description: draftAppearanceDesc.trim(),
					clothing: draftClothing.trim(),
					modifications: draftModifications.trim()
				},
				psychology: {
					mbti: draftMbti.trim() || 'INTJ',
					enneagram: draftEnneagram.trim() || '5w6',
					big5: {
						openness: Number(draftBig5.openness ?? 50),
						conscientiousness: Number(draftBig5.conscientiousness ?? 50),
						extraversion: Number(draftBig5.extraversion ?? 50),
						agreeableness: Number(draftBig5.agreeableness ?? 50),
						neuroticism: Number(draftBig5.neuroticism ?? 50)
					},
					moral_alignment: draftAlignment.trim() || 'True Neutral'
				},
				biography: draftBio.trim(),
				dynamic_attributes: attributes
			};
		}

		return {
			description: draftDescription.trim(),
			dynamic_attributes: attributes
		};
	}

	async function saveNodeEdits() {
		if (!node || !universe || isSaving) return;
		if (!draftName.trim()) {
			editorError = 'Entity name is required.';
			return;
		}

		isSaving = true;
		editorError = null;
		const nextPayload = buildUpdatedPayload();
		const patch = {
			name: draftName.trim(),
			category: draftCategory,
			description: draftDescription.trim(),
			payload: nextPayload
		};

		try {
			if (!ui.isLocalSession) {
				const response = await fetch(
					`/api/universe/${encodeURIComponent(universe.id)}/nodes/${encodeURIComponent(node.id)}`,
					{
						method: 'PATCH',
						headers: { 'Content-Type': 'application/json' },
						body: JSON.stringify({ ...patch, syncMentions: true })
					}
				);
				const data = await response.json().catch(() => ({}));
				if (!response.ok) {
					throw new Error(typeof data.error === 'string' ? data.error : 'Failed to save entity');
				}
				if (data.node) {
					ui.updateNode(node.id, data.node);
				} else {
					ui.updateNode(node.id, patch);
				}
				if (Array.isArray(data.syncedEdges)) {
					for (const edge of data.syncedEdges) {
						ui.addEdge(edge);
					}
				}
			} else {
				ui.updateNode(node.id, patch);
				const updatedNode = ui.nodes.find((n) => n.id === node.id);
				if (updatedNode) {
					const synced = syncLocalMentionEdges(updatedNode, ui.nodes, ui.edges);
					for (const edge of synced) {
						ui.addEdge(edge);
					}
				}
			}
			isEditing = false;
		} catch (error) {
			editorError = error instanceof Error ? error.message : 'Save failed';
		} finally {
			isSaving = false;
		}
	}

	async function handleDeleteNode() {
		if (!node || !universe) return;
		if (!ui.isLocalSession) {
			const response = await fetch(
				`/api/universe/${encodeURIComponent(universe.id)}/nodes/${encodeURIComponent(node.id)}`,
				{ method: 'DELETE' }
			);
			if (!response.ok) {
				editorError = 'Failed to delete entity';
				return;
			}
		}
		ui.removeNode(node.id);
		confirmDelete = false;
	}

	async function handleAddEdge() {
		if (!node || !universe || !newEdgeTarget) return;
		const contextText = newEdgeContext.trim() || 'Connected';
		editorError = null;

		if (!ui.isLocalSession) {
			const response = await fetch(`/api/universe/${encodeURIComponent(universe.id)}/edges`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					source: node.id,
					target: newEdgeTarget,
					visual_nature: newEdgeNature,
					relational_context: contextText
				})
			});
			const data = await response.json().catch(() => ({}));
			if (!response.ok || !data.edge) {
				editorError = typeof data.error === 'string' ? data.error : 'Failed to create connection';
				return;
			}
			ui.addEdge(data.edge);
		} else {
			ui.addEdge({
				id: `edge:${crypto.randomUUID()}`,
				source: node.id,
				target: newEdgeTarget,
				visual_nature: newEdgeNature,
				relational_context: contextText
			});
		}

		newEdgeTarget = '';
		newEdgeContext = '';
	}

	async function handleRemoveEdge(edgeId: string) {
		if (!universe) return;
		if (!ui.isLocalSession) {
			await fetch(
				`/api/universe/${encodeURIComponent(universe.id)}/edges/${encodeURIComponent(edgeId)}`,
				{ method: 'DELETE' }
			).catch(() => {});
		}
		ui.removeEdge(edgeId);
	}

	function natureBadgeClass(nature?: VisualNature): string {
		switch (nature) {
			case 'Positive':
				return 'bg-muted-teal/20 text-stone-800 border-muted-teal/50';
			case 'Negative':
				return 'bg-blush-rose/20 text-stone-800 border-blush-rose/50';
			case 'Hierarchical':
				return 'bg-sunlit-clay/20 text-stone-800 border-sunlit-clay/50';
			case 'Belonging':
				return 'bg-burnt-peach/20 text-stone-800 border-burnt-peach/50';
			default:
				return 'bg-stone-200 text-stone-700 border-stone-300';
		}
	}
</script>

<aside
	class="h-full bg-stone-50 border-l-1 border-solid border-stone-300 flex flex-col overflow-hidden shadow-sm z-30 transition-all duration-300 ease-in-out relative {isCollapsed
		? 'w-12'
		: 'w-full md:w-[400px]'}"
>
	<button
		type="button"
		onclick={toggleCollapse}
		class="absolute left-0 top-0 bottom-0 w-12 flex flex-col items-center py-6 hover:bg-stone-100 transition-colors z-40 {isCollapsed
			? 'opacity-100'
			: 'opacity-0 pointer-events-none'}"
		aria-label={isCollapsed ? 'Expand Codex' : 'Collapse Codex'}
	>
		<span class="i-lucide-scroll text-stone-500 text-lg mb-8"></span>
		<span
			class="font-heading text-[10px] items-center uppercase tracking-[0.3em] text-stone-500 [writing-mode:vertical-lr] rotate-180"
		>
			{node ? 'Entity Codex' : 'World Identity'}
		</span>
	</button>

	<div
		class="flex flex-col h-full w-full md:w-[400px] {isCollapsed
			? 'opacity-0 pointer-events-none'
			: 'opacity-100'}"
	>
		{#if node}
			<header class="p-5 border-b border-stone-200 bg-stone-100/70">
				<div class="flex justify-between items-center mb-3">
					<div class="flex items-center gap-2">
						<button
							type="button"
							onclick={toggleCollapse}
							class="p-1.5 hover:bg-stone-200 transition-colors hidden md:inline-flex"
							aria-label="Collapse panel"
						>
							<span class="i-lucide-chevron-right text-stone-500"></span>
						</button>
						<span class="font-sans text-[10px] uppercase tracking-widest text-stone-500 font-bold">
							Entity Codex
						</span>
					</div>
					<div class="flex items-center gap-1">
						{#if !isEditing}
							<button
								type="button"
								onclick={startEditing}
								class="px-2.5 py-1 text-[10px] font-sans font-bold uppercase tracking-wider border border-stone-300 bg-white text-stone-700 hover:border-burnt-peach hover:text-burnt-peach transition-colors"
							>
								Edit
							</button>
						{/if}
						<button
							type="button"
							onclick={closeSelection}
							class="p-1.5 hover:bg-stone-200 transition-colors"
							aria-label="Close entity codex"
						>
							<span class="i-lucide-x text-stone-600"></span>
						</button>
					</div>
				</div>

				<h2 class="font-heading text-xl font-bold text-stone-900 tracking-tight leading-tight">
					{node.name}
				</h2>
				<div class="mt-1.5 flex items-center gap-2">
					<span
						class="inline-block px-2 py-0.5 bg-stone-200 text-stone-700 font-sans text-[10px] uppercase tracking-wider font-bold"
					>
						{node.category}
					</span>
					{#if node.category === 'Unknown' && !isEditing}
						<button
							type="button"
							onclick={startEditing}
							class="text-[10px] font-sans font-bold uppercase tracking-wider text-burnt-peach hover:underline"
						>
							Promote Entity
						</button>
					{/if}
				</div>
			</header>

			<div
				class="flex-1 overflow-y-auto px-5 py-6 space-y-7"
				style="scrollbar-width: thin; scrollbar-color: #d7c3b2 transparent;"
			>
				{#if editorError}
					<p
						class="p-2.5 bg-red-50 border border-red-200 text-xs font-sans text-red-700"
						role="alert"
					>
						{editorError}
					</p>
				{/if}

				{#if isEditing}
					<form
						class="space-y-5"
						onsubmit={(e) => {
							e.preventDefault();
							saveNodeEdits();
						}}
					>
						<div class="space-y-1">
							<label
								for="codex-name"
								class="block font-sans text-[10px] uppercase tracking-widest text-stone-500 font-bold"
							>
								Name
							</label>
							<input
								id="codex-name"
								type="text"
								bind:value={draftName}
								class="w-full bg-white border border-stone-300 px-3 py-2 text-sm font-sans text-stone-900 focus:border-burnt-peach focus:outline-none"
							/>
						</div>

						<div class="space-y-1">
							<label
								for="codex-category"
								class="block font-sans text-[10px] uppercase tracking-widest text-stone-500 font-bold"
							>
								Category
							</label>
							<select
								id="codex-category"
								bind:value={draftCategory}
								class="w-full bg-white border border-stone-300 px-3 py-2 text-sm font-sans text-stone-900 focus:border-burnt-peach focus:outline-none"
							>
								{#each CATEGORIES as cat (cat)}
									<option value={cat}>{cat}</option>
								{/each}
							</select>
						</div>

						<div class="space-y-1">
							<label
								for="codex-desc"
								class="block font-sans text-[10px] uppercase tracking-widest text-stone-500 font-bold"
							>
								Description (type @ to mention)
							</label>
							<MentionTextarea
								id="codex-desc"
								bind:value={draftDescription}
								nodes={ui.nodes}
								excludeNodeId={node.id}
								rows={3}
							/>
						</div>

						{#if draftCategory === 'Character'}
							<fieldset class="space-y-3 border border-stone-200 bg-white p-3.5">
								<legend
									class="px-1 font-sans text-[10px] uppercase tracking-widest text-stone-500 font-bold"
								>
									Identity & Appearance
								</legend>
								<div class="grid grid-cols-2 gap-2.5">
									<input
										type="text"
										bind:value={draftAge}
										placeholder="Age"
										aria-label="Age"
										class="bg-stone-50 border border-stone-300 px-2.5 py-1.5 text-xs font-sans text-stone-900"
									/>
									<input
										type="text"
										bind:value={draftSpecies}
										placeholder="Species"
										aria-label="Species"
										class="bg-stone-50 border border-stone-300 px-2.5 py-1.5 text-xs font-sans text-stone-900"
									/>
									<input
										type="text"
										bind:value={draftGender}
										placeholder="Gender"
										aria-label="Gender"
										class="bg-stone-50 border border-stone-300 px-2.5 py-1.5 text-xs font-sans text-stone-900 col-span-2"
									/>
								</div>
								<input
									type="text"
									bind:value={draftAppearanceDesc}
									placeholder="Physical appearance"
									aria-label="Physical appearance"
									class="w-full bg-stone-50 border border-stone-300 px-2.5 py-1.5 text-xs font-sans text-stone-900"
								/>
								<input
									type="text"
									bind:value={draftClothing}
									placeholder="Clothing"
									aria-label="Clothing"
									class="w-full bg-stone-50 border border-stone-300 px-2.5 py-1.5 text-xs font-sans text-stone-900"
								/>
								<input
									type="text"
									bind:value={draftModifications}
									placeholder="Modifications or scars"
									aria-label="Modifications"
									class="w-full bg-stone-50 border border-stone-300 px-2.5 py-1.5 text-xs font-sans text-stone-900"
								/>
							</fieldset>

							<fieldset class="space-y-3 border border-stone-200 bg-white p-3.5">
								<legend
									class="px-1 font-sans text-[10px] uppercase tracking-widest text-stone-500 font-bold"
								>
									Psychology
								</legend>
								<div class="grid grid-cols-3 gap-2">
									<input
										type="text"
										bind:value={draftMbti}
										placeholder="MBTI"
										aria-label="MBTI"
										class="bg-stone-50 border border-stone-300 px-2 py-1.5 text-xs font-sans text-stone-900"
									/>
									<input
										type="text"
										bind:value={draftEnneagram}
										placeholder="Enneagram"
										aria-label="Enneagram"
										class="bg-stone-50 border border-stone-300 px-2 py-1.5 text-xs font-sans text-stone-900"
									/>
									<input
										type="text"
										bind:value={draftAlignment}
										placeholder="Alignment"
										aria-label="Moral Alignment"
										class="bg-stone-50 border border-stone-300 px-2 py-1.5 text-xs font-sans text-stone-900"
									/>
								</div>

								<div class="space-y-2.5 pt-1">
									{#each BIG5_KEYS as [key, label] (key)}
										<label class="block space-y-1">
											<span
												class="flex justify-between font-sans text-[10px] uppercase text-stone-600"
											>
												<span>{label}</span>
												<strong class="text-stone-900">{draftBig5[key]}%</strong>
											</span>
											<input
												type="range"
												min="1"
												max="100"
												bind:value={draftBig5[key]}
												class="w-full accent-burnt-peach"
											/>
										</label>
									{/each}
								</div>
							</fieldset>

							<div class="space-y-1">
								<label
									for="codex-bio"
									class="block font-sans text-[10px] uppercase tracking-widest text-stone-500 font-bold"
								>
									Biography (type @ to mention)
								</label>
								<MentionTextarea
									id="codex-bio"
									bind:value={draftBio}
									nodes={ui.nodes}
									excludeNodeId={node.id}
									rows={4}
								/>
							</div>
						{/if}

						<div class="space-y-1">
							<label
								for="codex-attrs"
								class="block font-sans text-[10px] uppercase tracking-widest text-stone-500 font-bold"
							>
								Attributes (comma-separated)
							</label>
							<input
								id="codex-attrs"
								type="text"
								bind:value={draftAttributes}
								class="w-full bg-white border border-stone-300 px-3 py-2 text-xs font-sans text-stone-900 focus:border-burnt-peach focus:outline-none"
							/>
						</div>

						<div class="flex items-center gap-2 pt-2">
							<button
								type="submit"
								disabled={isSaving}
								class="flex-1 bg-burnt-peach text-linen py-2.5 font-sans text-xs font-bold uppercase tracking-widest hover:opacity-90 disabled:opacity-50"
							>
								{isSaving ? 'Saving...' : 'Save Changes'}
							</button>
							<button
								type="button"
								onclick={() => (isEditing = false)}
								class="px-4 py-2.5 border border-stone-300 bg-white text-stone-700 font-sans text-xs font-bold uppercase tracking-wider hover:bg-stone-100"
							>
								Cancel
							</button>
						</div>
					</form>
				{:else}
					<section class="space-y-2">
						<h3 class="font-sans text-[10px] uppercase tracking-widest text-stone-500 font-bold">
							Description
						</h3>
						<div
							class="border-l-2 border-burnt-peach/50 pl-3.5 py-0.5 text-sm font-sans text-stone-700 leading-relaxed"
						>
							{#each parseTextWithMentions(node.description, ui.nodes) as seg, idx (idx)}
								{#if seg.type === 'text'}
									{seg.value}
								{:else if seg.targetNodeId}
									<button
										type="button"
										onclick={() => ui.selectNodeById(seg.targetNodeId!)}
										class="inline-flex items-center px-1.5 py-0.5 mx-0.5 bg-burnt-peach/12 border border-burnt-peach/40 text-stone-900 font-heading font-bold text-xs hover:bg-burnt-peach hover:text-linen transition-colors"
									>
										{seg.name}
									</button>
								{:else}
									<span
										class="inline-flex items-center px-1.5 py-0.5 mx-0.5 bg-stone-200 text-stone-700 text-xs font-medium"
									>
										{seg.name}
									</span>
								{/if}
							{/each}
						</div>
					</section>

					{#if node.category === 'Character'}
						{#if payload.identity}
							<section class="space-y-2.5">
								<h3
									class="font-sans text-[10px] uppercase tracking-widest text-stone-500 font-bold"
								>
									Identity
								</h3>
								<div class="grid grid-cols-2 gap-3 bg-white border border-stone-200 p-3">
									{#each Object.entries(payload.identity) as [key, value] (key)}
										<div>
											<span class="block font-sans text-[9px] uppercase text-stone-400">{key}</span>
											<span class="block font-sans text-xs text-stone-800 font-medium">
												{value}
											</span>
										</div>
									{/each}
								</div>
							</section>
						{/if}

						{#if payload.appearance}
							<section class="space-y-2">
								<h3
									class="font-sans text-[10px] uppercase tracking-widest text-stone-500 font-bold"
								>
									Appearance
								</h3>
								<div
									class="bg-white border border-stone-200 p-3 space-y-1.5 text-xs font-sans text-stone-700"
								>
									{#if payload.appearance.description}
										<p>{payload.appearance.description}</p>
									{/if}
									{#if payload.appearance.clothing}
										<p>
											<strong class="text-stone-900">Attire:</strong>
											{payload.appearance.clothing}
										</p>
									{/if}
									{#if payload.appearance.modifications}
										<p>
											<strong class="text-stone-900">Marks:</strong>
											{payload.appearance.modifications}
										</p>
									{/if}
								</div>
							</section>
						{/if}

						{#if payload.psychology}
							<section class="space-y-3">
								<h3
									class="font-sans text-[10px] uppercase tracking-widest text-stone-500 font-bold"
								>
									Psychology
								</h3>
								<div class="flex flex-wrap gap-1.5">
									{#if payload.psychology.mbti}
										<span
											class="px-2 py-0.5 bg-stone-800 text-linen text-[10px] font-bold uppercase"
										>
											{payload.psychology.mbti}
										</span>
									{/if}
									{#if payload.psychology.enneagram}
										<span
											class="px-2 py-0.5 border border-stone-300 bg-white text-stone-700 text-[10px] font-bold uppercase"
										>
											{payload.psychology.enneagram}
										</span>
									{/if}
									{#if payload.psychology.moral_alignment}
										<span
											class="px-2 py-0.5 bg-sunlit-clay/20 border border-sunlit-clay/40 text-stone-800 text-[10px] font-bold uppercase"
										>
											{payload.psychology.moral_alignment}
										</span>
									{/if}
								</div>

								{#if payload.psychology.big5}
									<div class="space-y-2.5 bg-white border border-stone-200 p-3">
										{#each BIG5_KEYS as [key, label] (key)}
											{@const score = payload.psychology.big5[key] ?? 50}
											<div class="space-y-1">
												<div class="flex justify-between items-center text-[10px] font-sans">
													<span class="uppercase text-stone-600">{label}</span>
													<span class="font-bold text-stone-900">{score}%</span>
												</div>
												<div class="h-1.5 w-full bg-stone-200 overflow-hidden">
													<div
														class="h-full bg-burnt-peach transition-all duration-300"
														style="width: {score}%"
													></div>
												</div>
											</div>
										{/each}
									</div>
								{/if}
							</section>
						{/if}

						{#if payload.biography}
							<section class="space-y-2">
								<h3
									class="font-sans text-[10px] uppercase tracking-widest text-stone-500 font-bold"
								>
									Biography
								</h3>
								<p
									class="font-sans text-xs text-stone-700 leading-relaxed bg-white border border-stone-200 p-3"
								>
									{#each parseTextWithMentions(payload.biography, ui.nodes) as seg, idx (idx)}
										{#if seg.type === 'text'}
											{seg.value}
										{:else if seg.targetNodeId}
											<button
												type="button"
												onclick={() => ui.selectNodeById(seg.targetNodeId!)}
												class="inline-flex items-center px-1.5 py-0.5 mx-0.5 bg-burnt-peach/12 border border-burnt-peach/40 text-stone-900 font-heading font-bold text-[11px] hover:bg-burnt-peach hover:text-linen transition-colors"
											>
												{seg.name}
											</button>
										{:else}
											<span
												class="inline-flex items-center px-1.5 py-0.5 mx-0.5 bg-stone-200 text-stone-700 text-[11px]"
											>
												{seg.name}
											</span>
										{/if}
									{/each}
								</p>
							</section>
						{/if}
					{/if}

					{#if Array.isArray(payload.dynamic_attributes) && payload.dynamic_attributes.length > 0}
						<section class="space-y-2">
							<h3 class="font-sans text-[10px] uppercase tracking-widest text-stone-500 font-bold">
								Attributes
							</h3>
							<div class="flex flex-wrap gap-1.5">
								{#each payload.dynamic_attributes as tag (tag)}
									<span class="px-2 py-0.5 bg-stone-200/80 text-stone-700 font-sans text-[11px]">
										#{tag}
									</span>
								{/each}
							</div>
						</section>
					{/if}

					<section class="space-y-3 pt-2 border-t border-stone-200">
						<h3 class="font-sans text-[10px] uppercase tracking-widest text-stone-500 font-bold">
							Relationships ({incidentEdges.length})
						</h3>

						{#if incidentEdges.length > 0}
							<div class="space-y-2">
								{#each incidentEdges as item (item.edge.id)}
									<div
										class="flex items-start justify-between gap-2 bg-white border border-stone-200 p-2.5"
									>
										<div class="min-w-0">
											<button
												type="button"
												onclick={() => ui.selectNodeById(item.otherId)}
												class="font-heading font-bold text-xs text-stone-900 hover:text-burnt-peach transition-colors text-left"
											>
												{item.isOutgoing ? '->' : '<-'}
												{item.otherName}
											</button>
											<div class="flex items-center gap-1.5 mt-1">
												<span
													class="px-1.5 py-0.25 text-[9px] font-sans uppercase font-bold border {natureBadgeClass(
														item.edge.visual_nature
													)}"
												>
													{item.edge.visual_nature ?? 'Neutral'}
												</span>
												<span class="text-[11px] font-sans text-stone-600 truncate">
													{item.edge.relational_context ?? 'Connected'}
												</span>
											</div>
										</div>
										<button
											type="button"
											onclick={() => handleRemoveEdge(item.edge.id)}
											class="p-1 text-stone-400 hover:text-red-700 transition-colors shrink-0"
											aria-label="Remove connection to {item.otherName}"
										>
											<span class="i-lucide-trash-2 text-xs"></span>
										</button>
									</div>
								{/each}
							</div>
						{:else}
							<p class="font-sans text-xs text-stone-500 italic">No linked entities yet.</p>
						{/if}

						{#if linkableNodes.length > 0}
							<div class="bg-stone-100/80 border border-stone-200 p-3 space-y-2">
								<span
									class="block font-sans text-[10px] uppercase tracking-wider font-bold text-stone-600"
								>
									Add Connection
								</span>
								<select
									bind:value={newEdgeTarget}
									aria-label="Target entity"
									class="w-full bg-white border border-stone-300 px-2.5 py-1.5 text-xs font-sans text-stone-900"
								>
									<option value="">Select target entity...</option>
									{#each linkableNodes as candidate (candidate.id)}
										<option value={candidate.id}>
											{candidate.name} ({candidate.category})
										</option>
									{/each}
								</select>
								<div class="grid grid-cols-2 gap-2">
									<select
										bind:value={newEdgeNature}
										aria-label="Relationship nature"
										class="bg-white border border-stone-300 px-2 py-1.5 text-xs font-sans text-stone-900"
									>
										{#each VISUAL_NATURES as nature (nature)}
											<option value={nature}>{nature}</option>
										{/each}
									</select>
									<input
										type="text"
										bind:value={newEdgeContext}
										placeholder="Context (e.g. Allies)"
										aria-label="Relationship context"
										class="bg-white border border-stone-300 px-2 py-1.5 text-xs font-sans text-stone-900"
									/>
								</div>
								<button
									type="button"
									onclick={handleAddEdge}
									disabled={!newEdgeTarget}
									class="w-full py-1.5 bg-stone-800 text-linen font-sans text-[10px] font-bold uppercase tracking-widest hover:bg-burnt-peach transition-colors disabled:opacity-30"
								>
									Link Entity
								</button>
							</div>
						{/if}
					</section>

					<section class="pt-3 border-t border-stone-200">
						{#if confirmDelete}
							<div class="bg-red-50 border border-red-200 p-3 space-y-2">
								<p class="font-sans text-xs text-red-800">
									Remove <strong>{node.name}</strong> and its connections?
								</p>
								<div class="flex gap-2">
									<button
										type="button"
										onclick={handleDeleteNode}
										class="px-3 py-1.5 bg-red-700 text-linen font-sans text-[10px] font-bold uppercase tracking-wider"
									>
										Confirm Delete
									</button>
									<button
										type="button"
										onclick={() => (confirmDelete = false)}
										class="px-3 py-1.5 border border-stone-300 bg-white text-stone-700 font-sans text-[10px] font-bold uppercase tracking-wider"
									>
										Cancel
									</button>
								</div>
							</div>
						{:else}
							<button
								type="button"
								onclick={() => (confirmDelete = true)}
								class="text-xs font-sans text-stone-500 hover:text-red-700 transition-colors inline-flex items-center gap-1.5"
							>
								<span class="i-lucide-trash-2 text-xs"></span>
								Delete Entity
							</button>
						{/if}
					</section>
				{/if}
			</div>
		{:else if universe}
			<header class="p-5 border-b border-stone-200 bg-stone-100/70">
				<div class="flex items-center gap-2">
					<button
						type="button"
						onclick={toggleCollapse}
						class="p-1.5 hover:bg-stone-200 transition-colors hidden md:inline-flex"
						aria-label="Collapse panel"
					>
						<span class="i-lucide-chevron-right text-stone-500"></span>
					</button>
					<span class="font-sans text-[10px] uppercase tracking-widest text-stone-500 font-bold">
						World Identity
					</span>
				</div>
			</header>

			<div
				class="flex-1 overflow-y-auto px-5 py-6 space-y-8"
				style="scrollbar-width: thin; scrollbar-color: #d7c3b2 transparent;"
			>
				<section>
					<h3 class="font-sans text-[10px] uppercase tracking-widest text-stone-500 font-bold mb-3">
						Premise
					</h3>
					<p class="font-sans text-sm text-stone-700 leading-relaxed font-medium">
						{universe.premise}
					</p>
				</section>

				<section>
					<h3 class="font-sans text-[10px] uppercase tracking-widest text-stone-500 font-bold mb-4">
						Constraints
					</h3>
					<div class="space-y-4">
						{#each universe.constraints as constraint, i (constraint)}
							<div class="flex gap-3">
								<span class="font-heading text-base text-stone-400 font-bold">
									{(i + 1).toString().padStart(2, '0')}
								</span>
								<p class="font-sans text-xs text-stone-700 pt-0.5 leading-relaxed">
									{constraint}
								</p>
							</div>
						{/each}
					</div>
				</section>
			</div>
		{/if}
	</div>
</aside>
