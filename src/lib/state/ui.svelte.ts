import { getContext, setContext } from 'svelte';
import type {
	AppEdge,
	AppEvent,
	AppNode,
	MobilePane,
	MutationState,
	PendingMutation,
	Universe,
	ViewMode,
	WorkspaceSection
} from './types.js';
import type { UniverseSnapshot } from '$lib/data/sample-universe.js';

const UI_STATE_KEY = Symbol('UI_STATE');

export function setNestedValue(
	target: Record<string, unknown>,
	path: string,
	value: unknown
): void {
	const segments = path.split('.').filter(Boolean);
	if (segments.length === 0) return;

	let cursor: Record<string, unknown> = target;
	for (let i = 0; i < segments.length - 1; i++) {
		const key = segments[i]!;
		const next = cursor[key];
		if (!next || typeof next !== 'object' || Array.isArray(next)) {
			cursor[key] = {};
		}
		cursor = cursor[key] as Record<string, unknown>;
	}

	const leaf = segments[segments.length - 1]!;
	cursor[leaf] = value;
}

export class UIState {
	currentView = $state<ViewMode>('genesis');
	activeSection = $state<WorkspaceSection>('chronicles');
	mobilePane = $state<MobilePane>('graph');
	dbStatus = $state<string>('disconnected');
	isLocalSession = $state<boolean>(false);

	universe = $state<Universe | null>(null);
	events = $state<AppEvent[]>([]);
	nodes = $state<AppNode[]>([]);
	edges = $state<AppEdge[]>([]);
	selectedNode = $state<AppNode | null>(null);

	mutationState = $state<MutationState>('idle');
	pendingMutation = $state<PendingMutation | null>(null);

	forgeDialogOpen = $state(false);
	exportDialogOpen = $state(false);
	commandPaletteOpen = $state(false);

	isCodexOpen = $derived(this.selectedNode !== null);

	setDbStatus(status: string) {
		this.dbStatus = status;
	}

	setView(view: ViewMode) {
		this.currentView = view;
	}

	setSection(section: WorkspaceSection) {
		this.activeSection = section;
	}

	setMobilePane(pane: MobilePane) {
		this.mobilePane = pane;
	}

	selectNode(node: AppNode | null) {
		this.selectedNode = node;
	}

	selectNodeById(nodeId: string) {
		const found = this.nodes.find((node) => node.id === nodeId) ?? null;
		this.selectedNode = found;
	}

	resetUniverse() {
		this.universe = null;
		this.nodes = [];
		this.edges = [];
		this.events = [];
		this.selectedNode = null;
		this.mutationState = 'idle';
		this.pendingMutation = null;
		this.isLocalSession = false;
		this.currentView = 'genesis';
		this.activeSection = 'chronicles';
	}

	setUniverse(u: Universe) {
		this.universe = u;
		this.currentView = 'architect';
	}

	updateUniverseMeta(patch: Partial<Pick<Universe, 'name' | 'premise' | 'constraints'>>) {
		if (!this.universe) return;
		this.universe = {
			...this.universe,
			...patch
		};
	}

	loadUniverseSnapshot(snapshot: UniverseSnapshot, options?: { isLocalSession?: boolean }) {
		this.universe = { ...snapshot.universe };
		this.nodes = snapshot.nodes.map((node) => ({
			...node,
			position: { ...node.position },
			payload: node.payload ? structuredClone(node.payload) : undefined
		}));
		this.edges = snapshot.edges.map((edge) => ({ ...edge }));
		this.events = snapshot.events.map((event) => ({ ...event }));
		this.selectedNode = null;
		this.mutationState = 'idle';
		this.pendingMutation = null;
		this.isLocalSession = options?.isLocalSession ?? false;
		this.currentView = 'architect';
		this.activeSection = 'chronicles';
	}

	addEvent(event: AppEvent) {
		this.events.push(event);
	}

	addNode(node: AppNode) {
		this.nodes.push(node);
	}

	updateNode(nodeId: string, updater: Partial<AppNode>) {
		const index = this.nodes.findIndex((node) => node.id === nodeId);
		if (index === -1) return;
		const existing = this.nodes[index]!;
		const updated: AppNode = {
			...existing,
			...updater,
			position: updater.position ? { ...updater.position } : existing.position,
			payload: updater.payload !== undefined ? updater.payload : existing.payload
		};
		this.nodes[index] = updated;
		if (this.selectedNode?.id === nodeId) {
			this.selectedNode = updated;
		}
	}

	removeNode(nodeId: string) {
		this.nodes = this.nodes.filter((node) => node.id !== nodeId);
		this.edges = this.edges.filter((edge) => edge.source !== nodeId && edge.target !== nodeId);
		if (this.selectedNode?.id === nodeId) {
			this.selectedNode = null;
		}
	}

	addEdge(edge: AppEdge) {
		const duplicate = this.edges.find(
			(existing) => existing.source === edge.source && existing.target === edge.target
		);
		if (duplicate) {
			this.updateEdge(duplicate.id, edge);
			return;
		}
		this.edges.push(edge);
	}

	updateEdge(edgeId: string, patch: Partial<AppEdge>) {
		const index = this.edges.findIndex((edge) => edge.id === edgeId);
		if (index === -1) return;
		this.edges[index] = {
			...this.edges[index]!,
			...patch
		};
	}

	removeEdge(edgeId: string) {
		this.edges = this.edges.filter((edge) => edge.id !== edgeId);
	}

	startMutation() {
		this.mutationState = 'calculating';
	}

	stageMutation(mutation: PendingMutation) {
		this.pendingMutation = mutation;
		this.mutationState = 'reviewing';
	}

	toggleMutationDiff(diffId: string) {
		if (!this.pendingMutation) return;
		this.pendingMutation = {
			...this.pendingMutation,
			diffs: this.pendingMutation.diffs.map((diff) =>
				diff.id === diffId ? { ...diff, accepted: !diff.accepted } : diff
			)
		};
	}

	commitMutation() {
		if (!this.pendingMutation) return;

		const acceptedDiffs = this.pendingMutation.diffs.filter((diff) => diff.accepted);

		const event: AppEvent = {
			id: crypto.randomUUID(),
			type: 'mutation',
			name: 'Mutation',
			message: this.pendingMutation.summary || this.pendingMutation.description,
			timestamp: Date.now()
		};
		this.addEvent(event);

		for (const diff of acceptedDiffs) {
			const node = this.nodes.find((n) => n.id === diff.nodeId);
			if (!node) continue;

			if (diff.field === 'name' || diff.field === 'description') {
				node[diff.field] = diff.newValue;
			} else if (diff.field.startsWith('payload.')) {
				if (!node.payload) {
					node.payload = {};
				}
				const nestedPath = diff.field.slice('payload.'.length);
				let parsedValue: unknown = diff.newValue;
				if (nestedPath === 'dynamic_attributes') {
					parsedValue = diff.newValue
						.split(',')
						.map((tag) => tag.trim())
						.filter(Boolean);
				}
				setNestedValue(node.payload, nestedPath, parsedValue);
			}
		}

		if (this.pendingMutation.nodesToCreate) {
			for (const newNode of this.pendingMutation.nodesToCreate) {
				this.addNode(newNode);
			}
		}

		if (this.pendingMutation.edgesToCreate) {
			for (const newEdge of this.pendingMutation.edgesToCreate) {
				this.addEdge(newEdge);
			}
		}

		if (this.pendingMutation.nodeIdsToDelete) {
			for (const deleteId of this.pendingMutation.nodeIdsToDelete) {
				this.removeNode(deleteId);
			}
		}

		this.mutationState = 'idle';
		this.pendingMutation = null;
	}

	abortMutation() {
		this.mutationState = 'idle';
		this.pendingMutation = null;
	}
}

export function initUIState(): UIState {
	return setContext(UI_STATE_KEY, new UIState());
}

export function getUIState(): UIState {
	const state = getContext<UIState>(UI_STATE_KEY);
	if (!state) {
		throw new Error('UIState not found');
	}
	return state;
}
