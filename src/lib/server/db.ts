import { Surreal } from 'surrealdb';
import { env } from '$env/dynamic/private';
import type { SeedResponse } from '../schemas/seed.js';
import type {
	CreateEdgeInput,
	CreateNodeInput,
	SearchQueryInput,
	UpdateEdgeInput,
	UpdateNodeInput,
	UpdateUniverseInput
} from '../schemas/api.js';
import type {
	AppEdge,
	AppEvent,
	AppNode,
	NodeCategory,
	Universe,
	UniverseSummary,
	VisualNature
} from '../state/types.js';
import { computeInitialLayout } from '../layout/graph-layout.js';
import { buildNodeId } from './generation/generation-ids.js';
import { normalizeName, parseMentionTokens } from './generation/mention-parser.js';
import type { MutationCommitInput } from '../schemas/mutation.js';
import { applyNestedFieldPatch } from './mutation.js';

const db = new Surreal();
const RECORD_ID_PATTERN = /^[a-z_][a-z0-9_]*:[a-z0-9._:-]+$/i;
let connectPromise: Promise<Surreal> | null = null;

function getDbConfig() {
	return {
		url: env.SURREAL_URL?.trim() || 'ws://localhost:8000/rpc',
		username: env.SURREAL_USER?.trim() || 'root',
		password: env.SURREAL_PASS?.trim() || 'root',
		namespace: env.SURREAL_NS?.trim() || 'taley',
		database: env.SURREAL_DB?.trim() || 'taley'
	};
}

export async function getDb(): Promise<Surreal> {
	if (db.status === 'connected') {
		return db;
	}
	if (connectPromise) {
		return connectPromise;
	}

	const config = getDbConfig();
	connectPromise = (async () => {
		try {
			await db.connect(config.url, {
				authentication: {
					username: config.username,
					password: config.password
				},
				namespace: config.namespace,
				database: config.database
			});
			return db;
		} catch (error: unknown) {
			const message = error instanceof Error ? error.message : String(error);
			if (/namespace|database/i.test(message) && /does not exist/i.test(message)) {
				throw new Error(
					`Database scope ${config.namespace}/${config.database} is missing. Run: bun run db:bootstrap`,
					{ cause: error }
				);
			}
			throw error;
		} finally {
			connectPromise = null;
		}
	})();

	return connectPromise;
}

export function assertSurrealQueryOk(result: unknown, operation: string): void {
	if (!Array.isArray(result)) {
		return;
	}

	for (const [index, statement] of result.entries()) {
		if (!statement || typeof statement !== 'object') {
			continue;
		}
		const status = (statement as { status?: unknown }).status;
		if (status === 'ERR') {
			const detail = (statement as { result?: unknown }).result;
			const detailText = typeof detail === 'string' ? detail : JSON.stringify(detail);
			throw new Error(
				`Database operation failed (${operation}) at statement ${index + 1}: ${detailText}`
			);
		}
	}
}

export function serializeRecordId(value: unknown): string {
	if (typeof value === 'string') {
		return value;
	}
	if (value && typeof value === 'object' && 'toString' in value) {
		return String(value);
	}
	return '';
}

function unwrapStatement<T>(result: unknown, index = 0): T {
	if (!Array.isArray(result)) {
		return result as T;
	}
	const entry = result[index];
	if (entry && typeof entry === 'object' && 'result' in entry && 'status' in entry) {
		return (entry as { result: T }).result;
	}
	return entry as T;
}

function mapRawNode(raw: Record<string, unknown>): AppNode {
	const rawPosition = raw.position as { x?: unknown; y?: unknown } | undefined;
	const x =
		typeof rawPosition?.x === 'number' && Number.isFinite(rawPosition.x) ? rawPosition.x : 0;
	const y =
		typeof rawPosition?.y === 'number' && Number.isFinite(rawPosition.y) ? rawPosition.y : 0;

	return {
		id: serializeRecordId(raw.id),
		name: typeof raw.name === 'string' ? raw.name : 'Unnamed',
		category: (typeof raw.category === 'string' ? raw.category : 'Unknown') as NodeCategory,
		description: typeof raw.description === 'string' ? raw.description : '',
		position: { x, y },
		payload:
			raw.payload && typeof raw.payload === 'object'
				? (raw.payload as Record<string, unknown>)
				: undefined
	};
}

function mapRawEdge(raw: Record<string, unknown>): AppEdge {
	return {
		id: serializeRecordId(raw.id),
		source: serializeRecordId(raw.in ?? raw.source),
		target: serializeRecordId(raw.out ?? raw.target),
		visual_nature: (typeof raw.visual_nature === 'string'
			? raw.visual_nature
			: 'Neutral') as VisualNature,
		relational_context:
			typeof raw.relational_context === 'string' ? raw.relational_context : 'Related'
	};
}

function mapRawUniverse(raw: Record<string, unknown>): Universe {
	return {
		id: serializeRecordId(raw.id),
		name: typeof raw.name === 'string' ? raw.name : 'Untitled Universe',
		premise: typeof raw.seed_premise === 'string' ? raw.seed_premise : '',
		constraints: Array.isArray(raw.constraints)
			? raw.constraints.filter((item): item is string => typeof item === 'string')
			: [],
		createdAt: raw.created_at ? String(raw.created_at) : undefined
	};
}

export async function persistUniverseSeed(data: SeedResponse) {
	const client = await getDb();
	const { universe, nodes, edges } = data;

	const universeId = universe.id || `universe:${crypto.randomUUID()}`;
	assertRecordId(universeId, 'universe.id');

	const uniqueNodes = new Map(nodes.map((node) => [node.id, node]));
	const uniqueEdges = new Map(edges.map((edge) => [`${edge.source}->${edge.target}`, edge]));
	const positions = computeInitialLayout([...uniqueNodes.values()]);

	await runQuery(
		client,
		`
		UPSERT type::record($id) CONTENT {
			name: $name,
			seed_premise: $premise,
			constraints: $constraints,
			created_at: time::now()
		}
	`,
		{
			id: universeId,
			name: universe.name,
			premise: universe.seed_premise,
			constraints: universe.constraints || []
		},
		'create_universe'
	);

	for (const node of uniqueNodes.values()) {
		assertRecordId(node.id, 'node.id');
		const position = positions.get(node.id) ?? { x: 0, y: 0 };
		await runQuery(
			client,
			`
			UPSERT type::record($id) CONTENT {
				universe: type::record($universeId),
				name: $name,
				category: $category,
				description: $description,
				payload: $payload,
				position: $position
			}
		`,
			{
				id: node.id,
				universeId,
				name: node.name,
				category: node.category,
				description: node.description,
				payload: node.payload || {},
				position
			},
			`create_node:${node.id}`
		);
	}

	await runQuery(
		client,
		`DELETE linked_to WHERE universe = type::record($universeId);`,
		{ universeId },
		'clear_universe_edges'
	);

	for (const edge of uniqueEdges.values()) {
		assertRecordId(edge.source, 'edge.source');
		assertRecordId(edge.target, 'edge.target');
		const visualNature = edge.visual_nature ?? 'Neutral';
		const relationalContext = edge.relational_context ?? 'Auto-generated';
		await runQuery(
			client,
			`
			LET $sourceRecord = type::record($source);
			LET $targetRecord = type::record($target);
			RELATE $sourceRecord->linked_to->$targetRecord
				CONTENT {
					universe: type::record($universeId),
					visual_nature: $visualNature,
					relational_context: $relationalContext
				}
		`,
			{
				source: edge.source,
				target: edge.target,
				universeId,
				visualNature,
				relationalContext
			},
			`relate_edge:${edge.source}->${edge.target}`
		);
	}

	return {
		universeId,
		positions: Object.fromEntries(positions)
	};
}

export async function listUniverses(): Promise<UniverseSummary[]> {
	const client = await getDb();
	const result = await runQuery(
		client,
		`
		SELECT * FROM universe ORDER BY created_at DESC;
		SELECT universe FROM node;
		SELECT universe FROM linked_to;
	`,
		undefined,
		'list_universes'
	);

	const universes = unwrapStatement<Record<string, unknown>[]>(result, 0) ?? [];
	const nodes = unwrapStatement<Record<string, unknown>[]>(result, 1) ?? [];
	const edges = unwrapStatement<Record<string, unknown>[]>(result, 2) ?? [];

	const nodeCounts = new Map<string, number>();
	for (const row of nodes) {
		const uid = serializeRecordId(row.universe);
		nodeCounts.set(uid, (nodeCounts.get(uid) ?? 0) + 1);
	}

	const edgeCounts = new Map<string, number>();
	for (const row of edges) {
		const uid = serializeRecordId(row.universe);
		edgeCounts.set(uid, (edgeCounts.get(uid) ?? 0) + 1);
	}

	return universes.map((raw) => {
		const mapped = mapRawUniverse(raw);
		return {
			...mapped,
			nodeCount: nodeCounts.get(mapped.id) ?? 0,
			edgeCount: edgeCounts.get(mapped.id) ?? 0
		};
	});
}

export async function getUniverseSnapshot(universeId: string): Promise<{
	universe: Universe;
	nodes: AppNode[];
	edges: AppEdge[];
	events: AppEvent[];
} | null> {
	assertRecordId(universeId, 'universeId');
	const client = await getDb();
	const result = await runQuery(
		client,
		`
		SELECT * FROM type::record($universeId);
		SELECT * FROM node WHERE universe = type::record($universeId);
		SELECT * FROM linked_to WHERE universe = type::record($universeId);
		SELECT * FROM chronicle_event WHERE universe = type::record($universeId) ORDER BY timestamp ASC;
	`,
		{ universeId },
		'get_universe_snapshot'
	);

	const universeRows = unwrapStatement<Record<string, unknown>[]>(result, 0) ?? [];
	const universeRaw = universeRows[0];
	if (!universeRaw) {
		return null;
	}

	const rawNodes = unwrapStatement<Record<string, unknown>[]>(result, 1) ?? [];
	const rawEdges = unwrapStatement<Record<string, unknown>[]>(result, 2) ?? [];
	const rawEvents = unwrapStatement<Record<string, unknown>[]>(result, 3) ?? [];

	const nodes = rawNodes.map(mapRawNode);
	const edges = rawEdges.map(mapRawEdge);
	const events: AppEvent[] = rawEvents.map((raw) => ({
		id: serializeRecordId(raw.id),
		type: (typeof raw.type === 'string' ? raw.type : 'mutation') as AppEvent['type'],
		name: typeof raw.name === 'string' ? raw.name : 'Event',
		message: typeof raw.message === 'string' ? raw.message : '',
		timestamp: typeof raw.timestamp === 'number' ? raw.timestamp : Date.now()
	}));

	return {
		universe: mapRawUniverse(universeRaw),
		nodes,
		edges,
		events
	};
}

export async function updateUniverse(
	universeId: string,
	input: UpdateUniverseInput
): Promise<Universe | null> {
	assertRecordId(universeId, 'universeId');
	const client = await getDb();

	const existing = await runQuery(
		client,
		`SELECT * FROM type::record($universeId);`,
		{ universeId },
		'check_universe_exists'
	);
	const rows = unwrapStatement<Record<string, unknown>[]>(existing, 0) ?? [];
	if (!rows[0]) {
		return null;
	}

	const patch: Record<string, unknown> = {};
	if (input.name !== undefined) patch.name = input.name;
	if (input.seed_premise !== undefined) patch.seed_premise = input.seed_premise;
	if (input.premise !== undefined) patch.seed_premise = input.premise;
	if (input.constraints !== undefined) patch.constraints = input.constraints;

	const updated = await runQuery(
		client,
		`UPDATE type::record($universeId) MERGE $patch RETURN AFTER;`,
		{ universeId, patch },
		'update_universe'
	);
	const updatedRows = unwrapStatement<Record<string, unknown>[]>(updated, 0) ?? [];
	return updatedRows[0] ? mapRawUniverse(updatedRows[0]) : null;
}

export async function deleteUniverse(universeId: string): Promise<boolean> {
	assertRecordId(universeId, 'universeId');
	const client = await getDb();

	const existing = await runQuery(
		client,
		`SELECT id FROM type::record($universeId);`,
		{ universeId },
		'check_universe_delete'
	);
	const rows = unwrapStatement<Record<string, unknown>[]>(existing, 0) ?? [];
	if (!rows[0]) {
		return false;
	}

	await runQuery(
		client,
		`
		DELETE linked_to WHERE universe = type::record($universeId);
		DELETE node WHERE universe = type::record($universeId);
		DELETE chronicle_event WHERE universe = type::record($universeId);
		DELETE type::record($universeId);
	`,
		{ universeId },
		'delete_universe'
	);

	return true;
}

function defaultPayloadForCategory(category: NodeCategory, description: string) {
	if (category === 'Character') {
		return {
			identity: { name: '', age: 30, species: 'Human', gender: 'Unspecified' },
			appearance: { description: '', clothing: '', modifications: 'None' },
			psychology: {
				mbti: 'INTJ',
				enneagram: '5w6',
				big5: {
					openness: 50,
					conscientiousness: 50,
					extraversion: 50,
					agreeableness: 50,
					neuroticism: 50
				},
				moral_alignment: 'True Neutral'
			},
			biography: description,
			dynamic_attributes: []
		};
	}

	return {
		description,
		dynamic_attributes: []
	};
}

async function syncMentionEdgesForNode(
	client: Surreal,
	universeId: string,
	node: AppNode
): Promise<AppEdge[]> {
	const secondaryText =
		node.category === 'Character'
			? typeof node.payload?.biography === 'string'
				? node.payload.biography
				: ''
			: typeof node.payload?.description === 'string'
				? node.payload.description
				: '';
	const combinedText = [node.description, secondaryText].filter(Boolean).join('\n');
	const tokens = parseMentionTokens(combinedText);
	if (tokens.length === 0) {
		return [];
	}

	const universeNodesResult = await runQuery(
		client,
		`SELECT id, name FROM node WHERE universe = type::record($universeId);`,
		{ universeId },
		'select_nodes_for_mention_sync'
	);
	const universeNodes = unwrapStatement<Record<string, unknown>[]>(universeNodesResult, 0) ?? [];
	const idByName = new Map<string, string>();
	for (const row of universeNodes) {
		const id = serializeRecordId(row.id);
		const name = typeof row.name === 'string' ? normalizeName(row.name) : '';
		if (id && name) {
			idByName.set(name, id);
		}
	}

	const syncedEdges: AppEdge[] = [];
	const seenTargets = new Set<string>();
	for (const token of tokens) {
		const targetId = idByName.get(normalizeName(token.name));
		if (!targetId || targetId === node.id || seenTargets.has(targetId)) {
			continue;
		}
		seenTargets.add(targetId);

		const existingResult = await runQuery(
			client,
			`
			SELECT * FROM linked_to
			WHERE universe = type::record($universeId)
				AND in = type::record($source)
				AND out = type::record($target);
		`,
			{ universeId, source: node.id, target: targetId },
			'check_mention_edge'
		);
		const existing = unwrapStatement<Record<string, unknown>[]>(existingResult, 0) ?? [];
		if (existing[0]) {
			syncedEdges.push(mapRawEdge(existing[0]));
			continue;
		}

		const createdResult = await runQuery(
			client,
			`
			LET $sourceRecord = type::record($source);
			LET $targetRecord = type::record($target);
			RELATE $sourceRecord->linked_to->$targetRecord
				CONTENT {
					universe: type::record($universeId),
					visual_nature: 'Neutral',
					relational_context: 'Referenced in codex'
				}
				RETURN AFTER;
		`,
			{ universeId, source: node.id, target: targetId },
			'create_mention_edge'
		);
		const created = unwrapStatement<Record<string, unknown>[]>(createdResult, 2) ?? [];
		if (created[0]) {
			syncedEdges.push(mapRawEdge(created[0]));
		}
	}

	return syncedEdges;
}

export async function createNode(
	universeId: string,
	input: CreateNodeInput
): Promise<{ node: AppNode; syncedEdges: AppEdge[] } | null> {
	assertRecordId(universeId, 'universeId');
	const client = await getDb();

	const universeCheck = await runQuery(
		client,
		`SELECT id FROM type::record($universeId);`,
		{ universeId },
		'check_universe_for_node'
	);
	if ((unwrapStatement<Record<string, unknown>[]>(universeCheck, 0) ?? []).length === 0) {
		return null;
	}

	const nodeId = buildNodeId(
		universeId,
		input.category.toLowerCase(),
		input.name,
		Date.now() % 100000
	);
	assertRecordId(nodeId, 'nodeId');

	const payload = input.payload ?? defaultPayloadForCategory(input.category, input.description);
	const position = input.position ?? { x: 420, y: 320 };

	const createdResult = await runQuery(
		client,
		`
		CREATE type::record($id) CONTENT {
			universe: type::record($universeId),
			name: $name,
			category: $category,
			description: $description,
			payload: $payload,
			position: $position
		} RETURN AFTER;
	`,
		{
			id: nodeId,
			universeId,
			name: input.name,
			category: input.category,
			description: input.description,
			payload,
			position
		},
		'create_single_node'
	);

	const createdRows = unwrapStatement<Record<string, unknown>[]>(createdResult, 0) ?? [];
	const node = mapRawNode(createdRows[0] ?? { id: nodeId, ...input, payload, position });
	const syncedEdges = await syncMentionEdgesForNode(client, universeId, node);
	return { node, syncedEdges };
}

export async function updateNode(
	universeId: string,
	nodeId: string,
	input: UpdateNodeInput
): Promise<{ node: AppNode; syncedEdges: AppEdge[] } | null> {
	assertRecordId(universeId, 'universeId');
	assertRecordId(nodeId, 'nodeId');
	const client = await getDb();

	const existingResult = await runQuery(
		client,
		`SELECT * FROM type::record($nodeId) WHERE universe = type::record($universeId);`,
		{ universeId, nodeId },
		'check_scoped_node'
	);
	const existingRows = unwrapStatement<Record<string, unknown>[]>(existingResult, 0) ?? [];
	if (!existingRows[0]) {
		return null;
	}

	const patch: Record<string, unknown> = {};
	if (input.name !== undefined) patch.name = input.name;
	if (input.category !== undefined) patch.category = input.category;
	if (input.description !== undefined) patch.description = input.description;
	if (input.position !== undefined) patch.position = input.position;
	if (input.payload !== undefined) patch.payload = input.payload;

	const updatedResult = await runQuery(
		client,
		`UPDATE type::record($nodeId) MERGE $patch RETURN AFTER;`,
		{ nodeId, patch },
		'update_scoped_node'
	);
	const updatedRows = unwrapStatement<Record<string, unknown>[]>(updatedResult, 0) ?? [];
	const node = mapRawNode(updatedRows[0] ?? existingRows[0]);
	const syncedEdges =
		input.syncMentions !== false ? await syncMentionEdgesForNode(client, universeId, node) : [];

	return { node, syncedEdges };
}

export async function deleteNode(universeId: string, nodeId: string): Promise<boolean> {
	assertRecordId(universeId, 'universeId');
	assertRecordId(nodeId, 'nodeId');
	const client = await getDb();

	const existingResult = await runQuery(
		client,
		`SELECT id FROM type::record($nodeId) WHERE universe = type::record($universeId);`,
		{ universeId, nodeId },
		'check_scoped_node_delete'
	);
	if ((unwrapStatement<Record<string, unknown>[]>(existingResult, 0) ?? []).length === 0) {
		return false;
	}

	await runQuery(
		client,
		`
		DELETE linked_to
		WHERE universe = type::record($universeId)
			AND (in = type::record($nodeId) OR out = type::record($nodeId));
		DELETE type::record($nodeId);
	`,
		{ universeId, nodeId },
		'delete_scoped_node'
	);

	return true;
}

export async function createEdge(
	universeId: string,
	input: CreateEdgeInput
): Promise<AppEdge | null> {
	assertRecordId(universeId, 'universeId');
	assertRecordId(input.source, 'source');
	assertRecordId(input.target, 'target');
	const client = await getDb();

	const endpointsResult = await runQuery(
		client,
		`
		SELECT id FROM type::record($source) WHERE universe = type::record($universeId);
		SELECT id FROM type::record($target) WHERE universe = type::record($universeId);
	`,
		{ universeId, source: input.source, target: input.target },
		'verify_edge_endpoints'
	);
	const sourceRows = unwrapStatement<Record<string, unknown>[]>(endpointsResult, 0) ?? [];
	const targetRows = unwrapStatement<Record<string, unknown>[]>(endpointsResult, 1) ?? [];
	if (!sourceRows[0] || !targetRows[0]) {
		return null;
	}

	await runQuery(
		client,
		`
		DELETE linked_to
		WHERE universe = type::record($universeId)
			AND in = type::record($source)
			AND out = type::record($target);
	`,
		{ universeId, source: input.source, target: input.target },
		'dedupe_single_edge'
	);

	const createdResult = await runQuery(
		client,
		`
		LET $sourceRecord = type::record($source);
		LET $targetRecord = type::record($target);
		RELATE $sourceRecord->linked_to->$targetRecord
			CONTENT {
				universe: type::record($universeId),
				visual_nature: $visualNature,
				relational_context: $relationalContext
			}
			RETURN AFTER;
	`,
		{
			universeId,
			source: input.source,
			target: input.target,
			visualNature: input.visual_nature,
			relationalContext: input.relational_context
		},
		'create_single_edge'
	);
	const createdRows = unwrapStatement<Record<string, unknown>[]>(createdResult, 2) ?? [];
	return createdRows[0] ? mapRawEdge(createdRows[0]) : null;
}

export async function updateEdge(
	universeId: string,
	edgeId: string,
	input: UpdateEdgeInput
): Promise<AppEdge | null> {
	assertRecordId(universeId, 'universeId');
	assertRecordId(edgeId, 'edgeId');
	const client = await getDb();

	const existingResult = await runQuery(
		client,
		`SELECT * FROM type::record($edgeId) WHERE universe = type::record($universeId);`,
		{ universeId, edgeId },
		'check_scoped_edge'
	);
	if ((unwrapStatement<Record<string, unknown>[]>(existingResult, 0) ?? []).length === 0) {
		return null;
	}

	const patch: Record<string, unknown> = {};
	if (input.visual_nature !== undefined) patch.visual_nature = input.visual_nature;
	if (input.relational_context !== undefined) patch.relational_context = input.relational_context;

	const updatedResult = await runQuery(
		client,
		`UPDATE type::record($edgeId) MERGE $patch RETURN AFTER;`,
		{ edgeId, patch },
		'update_scoped_edge'
	);
	const updatedRows = unwrapStatement<Record<string, unknown>[]>(updatedResult, 0) ?? [];
	return updatedRows[0] ? mapRawEdge(updatedRows[0]) : null;
}

export async function deleteEdge(universeId: string, edgeId: string): Promise<boolean> {
	assertRecordId(universeId, 'universeId');
	assertRecordId(edgeId, 'edgeId');
	const client = await getDb();

	const existingResult = await runQuery(
		client,
		`SELECT id FROM type::record($edgeId) WHERE universe = type::record($universeId);`,
		{ universeId, edgeId },
		'check_scoped_edge_delete'
	);
	if ((unwrapStatement<Record<string, unknown>[]>(existingResult, 0) ?? []).length === 0) {
		return false;
	}

	await runQuery(client, `DELETE type::record($edgeId);`, { edgeId }, 'delete_scoped_edge');
	return true;
}

export function buildSearchQuery(
	universeId: string,
	options: SearchQueryInput
): { sql: string; params: Record<string, unknown> } {
	assertRecordId(universeId, 'universeId');
	const conditions = ['universe = type::record($universeId)'];
	const params: Record<string, unknown> = { universeId };

	if (options.category && options.category !== 'All') {
		conditions.push('category = $category');
		params.category = options.category;
	}

	const trimmed = options.q.trim();
	if (trimmed.length > 0) {
		conditions.push(
			`(payload.biography @@ $q OR payload.description @@ $q OR string::lowercase(name) CONTAINS $qLower OR string::lowercase(description) CONTAINS $qLower OR array::any(payload.dynamic_attributes ?? [], |$tag| string::lowercase($tag) CONTAINS $qLower))`
		);
		params.q = trimmed;
		params.qLower = trimmed.toLowerCase();
	}

	return {
		sql: `SELECT * FROM node WHERE ${conditions.join(' AND ')} ORDER BY name ASC LIMIT 100;`,
		params
	};
}

export async function searchUniverseNodes(
	universeId: string,
	options: SearchQueryInput
): Promise<AppNode[]> {
	const client = await getDb();
	const { sql, params } = buildSearchQuery(universeId, options);
	const result = await runQuery(client, sql, params, 'search_universe_nodes');
	const rows = unwrapStatement<Record<string, unknown>[]>(result, 0) ?? [];
	return rows.map(mapRawNode);
}

export async function appendChronicleEvent(
	universeId: string,
	event: Omit<AppEvent, 'id'>
): Promise<AppEvent> {
	assertRecordId(universeId, 'universeId');
	const client = await getDb();
	const id = `chronicle_event:${crypto.randomUUID().replace(/-/g, '')}`;

	await runQuery(
		client,
		`
		CREATE type::record($id) CONTENT {
			universe: type::record($universeId),
			type: $type,
			name: $name,
			message: $message,
			timestamp: $timestamp
		};
	`,
		{
			id,
			universeId,
			type: event.type,
			name: event.name,
			message: event.message,
			timestamp: event.timestamp
		},
		'append_chronicle_event'
	);

	return { id, ...event };
}

export async function commitUniverseMutation(
	universeId: string,
	input: MutationCommitInput
): Promise<{
	updatedNodes: AppNode[];
	createdNodes: AppNode[];
	createdEdges: AppEdge[];
	deletedNodeIds: string[];
	event: AppEvent;
} | null> {
	assertRecordId(universeId, 'universeId');
	const snapshot = await getUniverseSnapshot(universeId);
	if (!snapshot) {
		return null;
	}

	const nodeMap = new Map(snapshot.nodes.map((node) => [node.id, node]));
	const acceptedDiffs = input.diffs.filter((diff) => diff.accepted);
	const touchedIds = new Set<string>();

	for (const diff of acceptedDiffs) {
		const existing = nodeMap.get(diff.nodeId);
		if (!existing) continue;
		const patched = applyNestedFieldPatch(existing, diff.field, diff.newValue);
		nodeMap.set(diff.nodeId, patched);
		touchedIds.add(diff.nodeId);
	}

	const updatedNodes: AppNode[] = [];
	for (const nodeId of touchedIds) {
		const patched = nodeMap.get(nodeId);
		if (!patched) continue;
		const res = await updateNode(universeId, nodeId, {
			name: patched.name,
			description: patched.description,
			payload: patched.payload,
			syncMentions: true
		});
		if (res) {
			updatedNodes.push(res.node);
		}
	}

	const createdNodes: AppNode[] = [];
	for (const toCreate of input.nodesToCreate) {
		const created = await createNode(universeId, {
			name: toCreate.name,
			category: toCreate.category,
			description: toCreate.description,
			payload: {
				description: toCreate.description,
				dynamic_attributes: toCreate.dynamic_attributes ?? []
			}
		});
		if (created) {
			createdNodes.push(created.node);
		}
	}

	const createdEdges: AppEdge[] = [];
	for (const edge of input.edgesToCreate) {
		const created = await createEdge(universeId, {
			source: edge.source,
			target: edge.target,
			visual_nature: edge.visual_nature,
			relational_context: edge.relational_context
		});
		if (created) {
			createdEdges.push(created);
		}
	}

	const deletedNodeIds: string[] = [];
	for (const nodeId of input.nodeIdsToDelete) {
		const deleted = await deleteNode(universeId, nodeId);
		if (deleted) {
			deletedNodeIds.push(nodeId);
		}
	}

	const event = await appendChronicleEvent(universeId, {
		type: 'mutation',
		name: 'Mutation',
		message: input.summary || input.description,
		timestamp: Date.now()
	});

	return {
		updatedNodes,
		createdNodes,
		createdEdges,
		deletedNodeIds,
		event
	};
}

export function assertRecordId(value: string, field: string) {
	if (!RECORD_ID_PATTERN.test(value)) {
		throw new Error(`Invalid record id in ${field}: ${value}`);
	}
}

export async function runQuery(
	client: Surreal,
	sql: string,
	params?: Record<string, unknown>,
	operation = 'query'
) {
	try {
		const result = params ? await client.query(sql, params) : await client.query(sql);
		assertSurrealQueryOk(result, operation);
		return result;
	} catch (error: unknown) {
		const message = error instanceof Error ? error.message : String(error);
		if (message.startsWith('Database operation failed (')) {
			throw error;
		}
		throw new Error(`Database operation failed (${operation}): ${message}`, { cause: error });
	}
}
