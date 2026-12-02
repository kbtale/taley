import type { AppEdge, AppNode, NodeCategory } from '$lib/state/types.js';

const MENTION_REGEX = /([a-z])!([^!]+)!\1(?:'s)?/g;

export type TextSegment =
	| { type: 'text'; value: string }
	| {
			type: 'mention';
			rawToken: string;
			name: string;
			categoryInitial: string;
			targetNodeId: string | null;
	  };

export interface ActiveAtQuery {
	start: number;
	end: number;
	query: string;
}

const CATEGORY_INITIALS: Record<NodeCategory, string> = {
	Character: 'c',
	Location: 'l',
	Artifact: 'a',
	Event: 'e',
	Collective: 'g',
	Concept: 'o',
	Phenomenon: 'p',
	Unknown: 'u'
};

export function getMentionCategoryInitial(category: NodeCategory): string {
	return CATEGORY_INITIALS[category] ?? 'u';
}

export function formatMentionToken(name: string, category: NodeCategory): string {
	const initial = getMentionCategoryInitial(category);
	return `${initial}!${name}!${initial}`;
}

export function normalizeEntityName(value: string): string {
	return value.toLowerCase().trim().replace(/\s+/g, ' ');
}

export function parseTextWithMentions(text: string, nodes: ReadonlyArray<AppNode>): TextSegment[] {
	if (!text) return [];

	const idByName = new Map<string, string>();
	for (const node of nodes) {
		idByName.set(normalizeEntityName(node.name), node.id);
	}

	const segments: TextSegment[] = [];
	let lastIndex = 0;

	for (const match of text.matchAll(MENTION_REGEX)) {
		const offset = match.index ?? 0;
		if (offset > lastIndex) {
			segments.push({ type: 'text', value: text.slice(lastIndex, offset) });
		}

		const rawToken = match[0];
		const categoryInitial = match[1] ?? '';
		const name = (match[2] ?? '').trim();
		const targetNodeId = idByName.get(normalizeEntityName(name)) ?? null;

		segments.push({
			type: 'mention',
			rawToken,
			name,
			categoryInitial,
			targetNodeId
		});

		lastIndex = offset + rawToken.length;
	}

	if (lastIndex < text.length) {
		segments.push({ type: 'text', value: text.slice(lastIndex) });
	}

	return segments;
}

export function findActiveAtQuery(text: string, cursorPos: number): ActiveAtQuery | null {
	const beforeCursor = text.slice(0, cursorPos);
	const atIndex = beforeCursor.lastIndexOf('@');
	if (atIndex === -1) return null;

	if (atIndex > 0) {
		const prevChar = beforeCursor[atIndex - 1] ?? '';
		if (!/[\s([{"']/.test(prevChar)) {
			return null;
		}
	}

	const query = beforeCursor.slice(atIndex + 1);
	if (/[\n\r!@]/.test(query) || query.length > 40) {
		return null;
	}

	return {
		start: atIndex,
		end: cursorPos,
		query
	};
}

export function syncLocalMentionEdges(
	sourceNode: AppNode,
	allNodes: ReadonlyArray<AppNode>,
	existingEdges: ReadonlyArray<AppEdge>
): AppEdge[] {
	const secondaryText =
		sourceNode.category === 'Character'
			? typeof sourceNode.payload?.biography === 'string'
				? sourceNode.payload.biography
				: ''
			: typeof sourceNode.payload?.description === 'string'
				? sourceNode.payload.description
				: '';

	const combined = [sourceNode.description, secondaryText].filter(Boolean).join('\n');
	const segments = parseTextWithMentions(combined, allNodes);
	const existingPairs = new Set(existingEdges.map((edge) => `${edge.source}->${edge.target}`));
	const created: AppEdge[] = [];

	for (const segment of segments) {
		if (segment.type !== 'mention' || !segment.targetNodeId) continue;
		if (segment.targetNodeId === sourceNode.id) continue;
		const key = `${sourceNode.id}->${segment.targetNodeId}`;
		if (existingPairs.has(key)) continue;
		existingPairs.add(key);

		created.push({
			id: `edge:mention-${sourceNode.id}-${segment.targetNodeId}`,
			source: sourceNode.id,
			target: segment.targetNodeId,
			visual_nature: 'Neutral',
			relational_context: 'Referenced in codex'
		});
	}

	return created;
}
