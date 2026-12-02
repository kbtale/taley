import { aiMutationProposalSchema, type MutationRequestInput } from '$lib/schemas/mutation.js';
import type {
	AppEdge,
	AppNode,
	MutationDiffItem,
	PendingMutation,
	Universe
} from '$lib/state/types.js';
import { requestTaleyAIMarkdown } from './ai.js';

export function readNestedField(node: AppNode, field: string): string {
	if (field === 'name') return node.name;
	if (field === 'description') return node.description;
	if (!field.startsWith('payload.') || !node.payload) return '';

	const segments = field.slice('payload.'.length).split('.').filter(Boolean);
	let cursor: unknown = node.payload;
	for (const segment of segments) {
		if (!cursor || typeof cursor !== 'object' || !(segment in cursor)) {
			return '';
		}
		cursor = (cursor as Record<string, unknown>)[segment];
	}

	if (Array.isArray(cursor)) {
		return cursor.map(String).join(', ');
	}
	if (cursor === null || cursor === undefined) {
		return '';
	}
	return String(cursor);
}

export function applyNestedFieldPatch(node: AppNode, field: string, newValue: string): AppNode {
	const cloned: AppNode = {
		...node,
		position: { ...node.position },
		payload: node.payload ? structuredClone(node.payload) : {}
	};

	if (field === 'name') {
		cloned.name = newValue;
		return cloned;
	}
	if (field === 'description') {
		cloned.description = newValue;
		return cloned;
	}
	if (!field.startsWith('payload.')) {
		return cloned;
	}

	const segments = field.slice('payload.'.length).split('.').filter(Boolean);
	if (segments.length === 0) return cloned;

	let cursor = cloned.payload as Record<string, unknown>;
	for (let i = 0; i < segments.length - 1; i++) {
		const segment = segments[i]!;
		const next = cursor[segment];
		if (!next || typeof next !== 'object' || Array.isArray(next)) {
			cursor[segment] = {};
		}
		cursor = cursor[segment] as Record<string, unknown>;
	}

	const leaf = segments[segments.length - 1]!;
	if (leaf === 'dynamic_attributes') {
		cursor[leaf] = newValue
			.split(',')
			.map((tag) => tag.trim())
			.filter(Boolean);
	} else if (
		segments.includes('big5') ||
		(segments[0] === 'identity' && leaf === 'age' && /^\d+$/.test(newValue.trim()))
	) {
		cursor[leaf] = Number(newValue.trim());
	} else {
		cursor[leaf] = newValue;
	}

	return cloned;
}

export function selectRelevantNodes(
	instruction: string,
	nodes: AppNode[],
	edges: AppEdge[],
	focusNodeIds: string[] = []
): AppNode[] {
	const lower = instruction.toLowerCase();
	const primaryIds = new Set<string>(focusNodeIds);

	for (const node of nodes) {
		if (lower.includes(node.name.toLowerCase())) {
			primaryIds.add(node.id);
		}
	}

	if (primaryIds.size === 0) {
		const fallback = nodes.filter((node) => node.category === 'Character').slice(0, 2);
		for (const node of fallback) {
			primaryIds.add(node.id);
		}
		if (nodes[0] && primaryIds.size === 0) {
			primaryIds.add(nodes[0].id);
		}
	}

	const expandedIds = new Set<string>(primaryIds);
	for (const edge of edges) {
		if (primaryIds.has(edge.source)) expandedIds.add(edge.target);
		if (primaryIds.has(edge.target)) expandedIds.add(edge.source);
	}

	return nodes.filter((node) => expandedIds.has(node.id)).slice(0, 8);
}

export function buildLocalMutationProposal(
	instruction: string,
	nodes: AppNode[],
	edges: AppEdge[],
	focusNodeIds: string[] = []
): PendingMutation {
	const candidates = selectRelevantNodes(instruction, nodes, edges, focusNodeIds).slice(0, 3);
	const diffs: MutationDiffItem[] = [];

	candidates.forEach((node, index) => {
		if (index === 0) {
			const oldDesc = node.description;
			diffs.push({
				id: crypto.randomUUID(),
				nodeId: node.id,
				nodeName: node.name,
				field: 'description',
				oldValue: oldDesc,
				newValue: `${oldDesc} Aftermath: ${instruction}`.trim(),
				accepted: true
			});
		}

		if (node.category === 'Character') {
			const oldBio = readNestedField(node, 'payload.biography');
			diffs.push({
				id: crypto.randomUUID(),
				nodeId: node.id,
				nodeName: node.name,
				field: 'payload.biography',
				oldValue: oldBio || 'No recorded biography.',
				newValue: `${oldBio ? `${oldBio} ` : ''}Reshaped by recent events: ${instruction}`,
				accepted: true
			});
		} else {
			const oldAttrs = readNestedField(node, 'payload.dynamic_attributes');
			const tag = instruction
				.toLowerCase()
				.replace(/[^a-z0-9\s]/g, '')
				.trim()
				.split(/\s+/)
				.slice(0, 2)
				.join('-');
			if (tag) {
				diffs.push({
					id: crypto.randomUUID(),
					nodeId: node.id,
					nodeName: node.name,
					field: 'payload.dynamic_attributes',
					oldValue: oldAttrs,
					newValue: oldAttrs ? `${oldAttrs}, ${tag}` : tag,
					accepted: true
				});
			}
		}
	});

	const affectedNodes = [...new Set(diffs.map((diff) => diff.nodeId))];
	return {
		id: crypto.randomUUID(),
		description: instruction,
		summary: `Ripple preview across ${affectedNodes.length} connected entities`,
		affectedNodes,
		diffs,
		nodesToCreate: [],
		edgesToCreate: [],
		nodeIdsToDelete: []
	};
}

function extractJsonObject(raw: string): unknown {
	const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
	const text = (fenced?.[1] ?? raw).trim();
	const start = text.indexOf('{');
	const end = text.lastIndexOf('}');
	if (start === -1 || end === -1 || end <= start) {
		throw new Error('AI mutation response did not contain a JSON object');
	}
	return JSON.parse(text.slice(start, end + 1));
}

export async function proposeUniverseMutation(options: {
	universe: Universe;
	nodes: AppNode[];
	edges: AppEdge[];
	request: MutationRequestInput;
}): Promise<{ mutation: PendingMutation; mode: 'ai' | 'local_preview' }> {
	const { universe, nodes, edges, request } = options;
	const neighborhood = selectRelevantNodes(
		request.instruction,
		nodes,
		edges,
		request.focusNodeIds ?? []
	);
	const nodeById = new Map(nodes.map((node) => [node.id, node]));

	const prompt = [
		`Universe: ${universe.name}`,
		`Premise: ${universe.premise}`,
		`Constraints: ${universe.constraints.join(' | ')}`,
		`Instruction: "${request.instruction}"`,
		'Relevant entities:',
		JSON.stringify(
			neighborhood.map((node) => ({
				id: node.id,
				name: node.name,
				category: node.category,
				description: node.description,
				payload: node.payload
			}))
		),
		'Return strictly one JSON object inside a ```json block with shape:',
		'{"summary":"string","nodeUpdates":[{"nodeId":"node:...","field":"description|payload.biography|payload.description|payload.psychology.moral_alignment|payload.dynamic_attributes","newValue":"string"}],"nodesToCreate":[],"edgesToCreate":[],"nodeIdsToDelete":[]}',
		'Only reference existing nodeIds from the provided list for nodeUpdates and nodeIdsToDelete.'
	].join('\n');

	try {
		const raw = await requestTaleyAIMarkdown({
			prompt,
			maxTokens: 3000,
			retries: 1,
			formatInstruction:
				'Return ONLY a single ```json code block containing the structured mutation proposal object.'
		});
		const parsed = aiMutationProposalSchema.parse(extractJsonObject(raw));

		const diffs: MutationDiffItem[] = [];
		for (const update of parsed.nodeUpdates) {
			const targetNode = nodeById.get(update.nodeId);
			if (!targetNode) continue;
			const oldValue = readNestedField(targetNode, update.field);
			if (oldValue === update.newValue) continue;
			diffs.push({
				id: crypto.randomUUID(),
				nodeId: targetNode.id,
				nodeName: targetNode.name,
				field: update.field,
				oldValue,
				newValue: update.newValue,
				accepted: true
			});
		}

		const affectedNodes = [...new Set(diffs.map((diff) => diff.nodeId))];
		return {
			mode: 'ai',
			mutation: {
				id: crypto.randomUUID(),
				description: request.instruction,
				summary: parsed.summary,
				affectedNodes,
				diffs,
				nodesToCreate: parsed.nodesToCreate.map((node, index) => ({
					id: node.id ?? `node:${node.category.toLowerCase()}-mut-${index}-${Date.now()}`,
					name: node.name,
					category: node.category,
					description: node.description,
					position: { x: 480 + index * 240, y: 420 },
					payload: {
						description: node.description,
						dynamic_attributes: node.dynamic_attributes ?? []
					}
				})),
				edgesToCreate: parsed.edgesToCreate.map((edge) => ({
					id: crypto.randomUUID(),
					source: edge.source,
					target: edge.target,
					visual_nature: edge.visual_nature,
					relational_context: edge.relational_context
				})),
				nodeIdsToDelete: parsed.nodeIdsToDelete.filter((id) => nodeById.has(id))
			}
		};
	} catch {
		return {
			mode: 'local_preview',
			mutation: buildLocalMutationProposal(
				request.instruction,
				nodes,
				edges,
				request.focusNodeIds ?? []
			)
		};
	}
}
