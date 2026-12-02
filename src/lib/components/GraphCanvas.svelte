<script lang="ts">
	import { getUIState } from '$lib/state/ui.svelte.js';
	import { computeInitialLayout } from '$lib/layout/graph-layout.js';
	import BiologicalNode from './nodes/BiologicalNode.svelte';
	import GenericNode from './nodes/GenericNode.svelte';
	import CanvasControls from './CanvasControls.svelte';
	import type { AppEdge, AppNode, NodeCategory, VisualNature } from '$lib/state/types.js';

	const ui = getUIState();

	const ALL_CATEGORIES: Array<'All' | NodeCategory> = [
		'All',
		'Character',
		'Location',
		'Collective',
		'Event',
		'Phenomenon',
		'Concept',
		'Artifact',
		'Unknown'
	];

	const EDGE_STYLES: Record<VisualNature, { stroke: string; dash: string }> = {
		Positive: { stroke: '#5E9E94', dash: '' },
		Negative: { stroke: '#C45371', dash: '6 4' },
		Hierarchical: { stroke: '#D9842B', dash: '' },
		Belonging: { stroke: '#F17752', dash: '3 4' },
		Neutral: { stroke: '#8C847C', dash: '' }
	};

	let viewportEl = $state<HTMLDivElement | null>(null);
	let zoom = $state(0.82);
	let panX = $state(60);
	let panY = $state(40);
	let activeCategory = $state<'All' | NodeCategory>('All');
	let showLabels = $state(false);
	let hoveredEdgeId = $state<string | null>(null);
	let lastFittedUniverseId = $state<string | null>(null);

	let isPanning = $state(false);
	let panStartX = 0;
	let panStartY = 0;
	let panOriginX = 0;
	let panOriginY = 0;

	let draggingNodeId = $state<string | null>(null);
	let dragStartClientX = 0;
	let dragStartClientY = 0;
	let dragOriginNodeX = 0;
	let dragOriginNodeY = 0;
	let dragMoved = false;

	const persistTimers: Record<string, ReturnType<typeof setTimeout>> = {};

	const visibleNodes = $derived(
		activeCategory === 'All'
			? ui.nodes
			: ui.nodes.filter((node) => node.category === activeCategory)
	);

	const visibleNodeMap = $derived(
		Object.fromEntries(visibleNodes.map((node) => [node.id, node])) as Record<string, AppNode>
	);

	const visibleEdges = $derived(
		ui.edges.filter(
			(edge) => Boolean(visibleNodeMap[edge.source]) && Boolean(visibleNodeMap[edge.target])
		)
	);

	const selectedId = $derived(ui.selectedNode?.id ?? null);

	const connectedNodeIds = $derived.by(() => {
		const ids: string[] = [];
		if (!selectedId) return ids;
		for (const edge of visibleEdges) {
			if (edge.source === selectedId && !ids.includes(edge.target)) ids.push(edge.target);
			if (edge.target === selectedId && !ids.includes(edge.source)) ids.push(edge.source);
		}
		return ids;
	});

	const availableCategories = $derived.by(() => {
		const present = ui.nodes.map((node) => node.category);
		return ALL_CATEGORIES.filter((cat) => cat === 'All' || present.includes(cat));
	});

	$effect(() => {
		const uid = ui.universe?.id ?? null;
		if (uid && uid !== lastFittedUniverseId && ui.nodes.length > 0 && viewportEl) {
			lastFittedUniverseId = uid;
			fitView();
		}
	});

	function fitView() {
		if (!viewportEl || visibleNodes.length === 0) return;
		const rect = viewportEl.getBoundingClientRect();
		if (rect.width === 0 || rect.height === 0) return;

		let minX = Infinity;
		let maxX = -Infinity;
		let minY = Infinity;
		let maxY = -Infinity;
		for (const node of visibleNodes) {
			minX = Math.min(minX, node.position.x - 80);
			maxX = Math.max(maxX, node.position.x + 180);
			minY = Math.min(minY, node.position.y - 60);
			maxY = Math.max(maxY, node.position.y + 120);
		}

		const graphW = Math.max(300, maxX - minX);
		const graphH = Math.max(240, maxY - minY);
		const padding = 80;
		const nextZoom = Math.min(
			1.15,
			Math.max(0.35, Math.min((rect.width - padding) / graphW, (rect.height - padding) / graphH))
		);

		zoom = Number(nextZoom.toFixed(2));
		panX = Math.round((rect.width - graphW * zoom) / 2 - minX * zoom);
		panY = Math.round((rect.height - graphH * zoom) / 2 - minY * zoom);
	}

	function zoomIn() {
		zoom = Math.min(2, Number((zoom * 1.18).toFixed(2)));
	}

	function zoomOut() {
		zoom = Math.max(0.25, Number((zoom / 1.18).toFixed(2)));
	}

	function autoLayout() {
		const layout = computeInitialLayout(ui.nodes);
		for (const node of ui.nodes) {
			const nextPos = layout.get(node.id);
			if (nextPos) {
				ui.updateNode(node.id, { position: nextPos });
				schedulePersistPosition(node.id, nextPos);
			}
		}
		fitView();
	}

	function schedulePersistPosition(nodeId: string, position: { x: number; y: number }) {
		if (ui.isLocalSession || !ui.universe) return;
		const existingTimer = persistTimers[nodeId];
		if (existingTimer) clearTimeout(existingTimer);

		const universeId = ui.universe.id;
		const timer = setTimeout(() => {
			delete persistTimers[nodeId];
			fetch(`/api/universe/${encodeURIComponent(universeId)}/nodes/${encodeURIComponent(nodeId)}`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ position, syncMentions: false })
			}).catch(() => {});
		}, 350);
		persistTimers[nodeId] = timer;
	}

	function handleWheel(event: WheelEvent) {
		event.preventDefault();
		if (!viewportEl) return;
		const rect = viewportEl.getBoundingClientRect();
		const pointerX = event.clientX - rect.left;
		const pointerY = event.clientY - rect.top;
		const factor = event.deltaY < 0 ? 1.09 : 0.92;
		const nextZoom = Math.min(2, Math.max(0.25, Number((zoom * factor).toFixed(3))));
		const ratio = nextZoom / zoom;
		panX = pointerX - (pointerX - panX) * ratio;
		panY = pointerY - (pointerY - panY) * ratio;
		zoom = nextZoom;
	}

	function handleCanvasPointerDown(event: PointerEvent) {
		if (event.button !== 0) return;
		if ((event.target as HTMLElement).closest('[data-graph-node]')) return;
		isPanning = true;
		panStartX = event.clientX;
		panStartY = event.clientY;
		panOriginX = panX;
		panOriginY = panY;
		(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
	}

	function handleNodePointerDown(event: PointerEvent, node: AppNode) {
		if (event.button !== 0) return;
		event.stopPropagation();
		draggingNodeId = node.id;
		dragStartClientX = event.clientX;
		dragStartClientY = event.clientY;
		dragOriginNodeX = node.position.x;
		dragOriginNodeY = node.position.y;
		dragMoved = false;
	}

	function handlePointerMove(event: PointerEvent) {
		if (draggingNodeId) {
			const dx = event.clientX - dragStartClientX;
			const dy = event.clientY - dragStartClientY;
			if (!dragMoved && Math.hypot(dx, dy) > 4) {
				dragMoved = true;
			}
			if (dragMoved) {
				const nextPos = {
					x: Math.round(dragOriginNodeX + dx / zoom),
					y: Math.round(dragOriginNodeY + dy / zoom)
				};
				ui.updateNode(draggingNodeId, { position: nextPos });
			}
			return;
		}

		if (isPanning) {
			panX = panOriginX + (event.clientX - panStartX);
			panY = panOriginY + (event.clientY - panStartY);
		}
	}

	function handlePointerUp() {
		if (draggingNodeId) {
			const finishedId = draggingNodeId;
			draggingNodeId = null;
			if (dragMoved) {
				const updated = ui.nodes.find((n) => n.id === finishedId);
				if (updated) {
					schedulePersistPosition(finishedId, updated.position);
				}
			}
		}
		isPanning = false;
	}

	function handleNodeClick(node: AppNode) {
		if (dragMoved) {
			dragMoved = false;
			return;
		}
		ui.selectNode(node);
	}

	function edgeGeometry(edge: AppEdge) {
		const source = visibleNodeMap[edge.source];
		const target = visibleNodeMap[edge.target];
		if (!source || !target) return null;

		const sx = source.position.x + 48;
		const sy = source.position.y + 24;
		const tx = target.position.x + 48;
		const ty = target.position.y + 24;
		const mx = (sx + tx) / 2;
		const my = (sy + ty) / 2;
		const dx = tx - sx;
		const dy = ty - sy;
		const dist = Math.hypot(dx, dy) || 1;
		const curveOffset = Math.min(44, dist * 0.14);
		const cx = mx - (dy / dist) * curveOffset;
		const cy = my + (dx / dist) * curveOffset;
		const labelX = 0.25 * sx + 0.5 * cx + 0.25 * tx;
		const labelY = 0.25 * sy + 0.5 * cy + 0.25 * ty;

		return {
			path: `M ${sx} ${sy} Q ${cx} ${cy} ${tx} ${ty}`,
			labelX,
			labelY
		};
	}
</script>

<div
	bind:this={viewportEl}
	class="flex-1 relative overflow-hidden canvas-grid select-none {isPanning
		? 'cursor-grabbing'
		: 'cursor-grab'}"
	onwheel={handleWheel}
	onpointerdown={handleCanvasPointerDown}
	onpointermove={handlePointerMove}
	onpointerup={handlePointerUp}
	onpointercancel={handlePointerUp}
	onclick={(e) => {
		if (e.target === e.currentTarget && !dragMoved) {
			ui.selectNode(null);
		}
	}}
	onkeydown={(e) => {
		if (e.key === 'Escape') {
			ui.selectNode(null);
		}
	}}
	tabindex="-1"
	role="application"
	aria-label="World storyboard graph canvas"
>
	<div
		class="absolute top-4 left-4 right-4 z-20 flex flex-wrap items-center gap-1.5 pointer-events-none"
	>
		<div
			class="flex flex-wrap items-center gap-1 bg-stone-50/95 backdrop-blur px-2 py-1.5 border border-stone-300 shadow-xs pointer-events-auto"
		>
			{#each availableCategories as category (category)}
				<button
					type="button"
					onclick={() => (activeCategory = category)}
					class="px-2 py-0.5 font-sans text-[10px] uppercase tracking-wider font-bold transition-colors {activeCategory ===
					category
						? 'bg-burnt-peach text-linen'
						: 'text-stone-600 hover:bg-stone-200'}"
				>
					{category}
				</button>
			{/each}
		</div>

		<div
			class="ml-auto hidden sm:flex items-center gap-3 bg-stone-50/90 backdrop-blur px-3 py-1.5 border border-stone-200 text-[10px] font-sans uppercase tracking-wider text-stone-600 pointer-events-auto"
		>
			<span>{visibleNodes.length} Entities</span>
			<span class="text-stone-300">|</span>
			<span>{visibleEdges.length} Links</span>
		</div>
	</div>

	<div
		class="absolute inset-0 origin-top-left pointer-events-none"
		style="transform: translate({panX}px, {panY}px) scale({zoom});"
	>
		<svg class="absolute inset-0 overflow-visible w-1 h-1" aria-hidden="true">
			<defs>
				<marker
					id="arrow-positive"
					viewBox="0 0 10 10"
					refX="9"
					refY="5"
					markerWidth="6"
					markerHeight="6"
					orient="auto-start-reverse"
				>
					<path d="M 0 1 L 10 5 L 0 9 z" fill="#5E9E94" />
				</marker>
				<marker
					id="arrow-negative"
					viewBox="0 0 10 10"
					refX="9"
					refY="5"
					markerWidth="6"
					markerHeight="6"
					orient="auto-start-reverse"
				>
					<path d="M 0 1 L 10 5 L 0 9 z" fill="#C45371" />
				</marker>
				<marker
					id="arrow-hierarchical"
					viewBox="0 0 10 10"
					refX="9"
					refY="5"
					markerWidth="6"
					markerHeight="6"
					orient="auto-start-reverse"
				>
					<path d="M 0 1 L 10 5 L 0 9 z" fill="#D9842B" />
				</marker>
				<marker
					id="arrow-belonging"
					viewBox="0 0 10 10"
					refX="9"
					refY="5"
					markerWidth="6"
					markerHeight="6"
					orient="auto-start-reverse"
				>
					<path d="M 0 1 L 10 5 L 0 9 z" fill="#F17752" />
				</marker>
				<marker
					id="arrow-neutral"
					viewBox="0 0 10 10"
					refX="9"
					refY="5"
					markerWidth="6"
					markerHeight="6"
					orient="auto-start-reverse"
				>
					<path d="M 0 1 L 10 5 L 0 9 z" fill="#8C847C" />
				</marker>
			</defs>

			{#each visibleEdges as edge (edge.id)}
				{@const geom = edgeGeometry(edge)}
				{#if geom}
					{@const nature = edge.visual_nature ?? 'Neutral'}
					{@const style = EDGE_STYLES[nature] ?? EDGE_STYLES.Neutral}
					{@const isIncident = selectedId === edge.source || selectedId === edge.target}
					{@const isHovered = hoveredEdgeId === edge.id}
					{@const dimmed = selectedId !== null && !isIncident}
					<g
						role="presentation"
						class="pointer-events-auto cursor-pointer"
						onpointerenter={() => (hoveredEdgeId = edge.id)}
						onpointerleave={() => {
							if (hoveredEdgeId === edge.id) hoveredEdgeId = null;
						}}
					>
						<path d={geom.path} fill="none" stroke="transparent" stroke-width="14" />
						<path
							data-graph-edge={edge.id}
							data-visual-nature={nature}
							d={geom.path}
							fill="none"
							stroke={style.stroke}
							stroke-width={isHovered || isIncident ? 2.5 : 1.75}
							stroke-dasharray={style.dash}
							stroke-opacity={dimmed ? 0.2 : isHovered || isIncident ? 0.95 : 0.65}
							marker-end="url(#arrow-{nature.toLowerCase()})"
						/>
					</g>
				{/if}
			{/each}
		</svg>

		{#each visibleEdges as edge (edge.id)}
			{@const geom = edgeGeometry(edge)}
			{@const isIncident = selectedId === edge.source || selectedId === edge.target}
			{@const isHovered = hoveredEdgeId === edge.id}
			{#if geom && edge.relational_context && (showLabels || isHovered || isIncident)}
				<div
					class="absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 bg-stone-50/95 border border-stone-300 text-[10px] font-sans text-stone-700 whitespace-nowrap shadow-xs pointer-events-none z-10"
					style="left: {geom.labelX}px; top: {geom.labelY}px;"
				>
					{edge.relational_context}
				</div>
			{/if}
		{/each}

		{#each visibleNodes as node (node.id)}
			{@const isMutating =
				ui.mutationState === 'reviewing' &&
				(ui.pendingMutation?.affectedNodes.includes(node.id) ?? false)}
			{@const isSelected = selectedId === node.id}
			{@const isConnected = connectedNodeIds.includes(node.id)}
			{@const isDimmed = selectedId !== null && !isSelected && !isConnected}
			<div
				role="presentation"
				data-graph-node={node.id}
				class="absolute pointer-events-auto"
				style="left: {node.position.x}px; top: {node.position.y}px;"
				onpointerdown={(e) => handleNodePointerDown(e, node)}
			>
				{#if node.category === 'Character'}
					<BiologicalNode
						{node}
						onclick={handleNodeClick}
						mutating={isMutating}
						selected={isSelected}
						connected={isConnected}
						dimmed={isDimmed}
					/>
				{:else}
					<GenericNode
						{node}
						onclick={handleNodeClick}
						mutating={isMutating}
						selected={isSelected}
						connected={isConnected}
						dimmed={isDimmed}
					/>
				{/if}
			</div>
		{/each}
	</div>

	<CanvasControls
		{zoom}
		{showLabels}
		onzoomin={zoomIn}
		onzoomout={zoomOut}
		oncenter={fitView}
		onautolayout={autoLayout}
		ontogglelabels={() => (showLabels = !showLabels)}
	/>
</div>

<style>
	.canvas-grid {
		background-color: #faf0e6;
		background-image: radial-gradient(#d7c3b2 0.8px, transparent 0.8px);
		background-size: 24px 24px;
	}
</style>
