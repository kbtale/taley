export type ViewMode = 'genesis' | 'architect' | 'mutation';

export type WorkspaceSection = 'chronicles' | 'atlas' | 'lexicon' | 'settings';

export type MobilePane = 'graph' | 'feed' | 'codex' | 'search';

export interface Universe {
	id: string;
	name: string;
	premise: string;
	constraints: string[];
	createdAt?: string;
}

export interface UniverseSummary {
	id: string;
	name: string;
	premise: string;
	constraints: string[];
	createdAt?: string;
	nodeCount: number;
	edgeCount: number;
}

export type EventType = 'node_added' | 'mutation' | 'discovery';

export interface AppEvent {
	id: string;
	type: EventType;
	name: string;
	message: string;
	timestamp: number;
}

export type NodeCategory =
	| 'Character'
	| 'Location'
	| 'Artifact'
	| 'Event'
	| 'Collective'
	| 'Concept'
	| 'Phenomenon'
	| 'Unknown';

export type VisualNature = 'Positive' | 'Negative' | 'Hierarchical' | 'Neutral' | 'Belonging';

export interface AppNode {
	id: string;
	name: string;
	category: NodeCategory;
	description: string;
	position: { x: number; y: number };
	payload?: Record<string, unknown>;
}

export interface AppEdge {
	id: string;
	source: string;
	target: string;
	label?: string;
	visual_nature?: VisualNature;
	relational_context?: string;
}

export type MutationState = 'idle' | 'calculating' | 'reviewing';

export interface MutationDiffItem {
	id: string;
	nodeId: string;
	nodeName: string;
	field: string;
	oldValue: string;
	newValue: string;
	accepted: boolean;
}

export interface PendingMutation {
	id: string;
	description: string;
	summary?: string;
	affectedNodes: string[];
	diffs: MutationDiffItem[];
	nodesToCreate?: AppNode[];
	edgesToCreate?: AppEdge[];
	nodeIdsToDelete?: string[];
}
