import { Surreal } from 'surrealdb';
import { env } from '$env/dynamic/private';
import type { SeedResponse } from '../schemas/seed.js';
import { computeInitialLayout } from '../layout/graph-layout.js';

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
