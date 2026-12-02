import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
	listUniversesMock,
	getUniverseSnapshotMock,
	updateUniverseMock,
	deleteUniverseMock,
	createNodeMock,
	updateNodeMock,
	deleteNodeMock,
	createEdgeMock,
	updateEdgeMock,
	deleteEdgeMock,
	searchUniverseNodesMock
} = vi.hoisted(() => ({
	listUniversesMock: vi.fn(),
	getUniverseSnapshotMock: vi.fn(),
	updateUniverseMock: vi.fn(),
	deleteUniverseMock: vi.fn(),
	createNodeMock: vi.fn(),
	updateNodeMock: vi.fn(),
	deleteNodeMock: vi.fn(),
	createEdgeMock: vi.fn(),
	updateEdgeMock: vi.fn(),
	deleteEdgeMock: vi.fn(),
	searchUniverseNodesMock: vi.fn()
}));

vi.mock('$lib/server/db', async (importOriginal) => {
	const actual = await importOriginal<typeof import('$lib/server/db')>();
	return {
		...actual,
		listUniverses: listUniversesMock,
		getUniverseSnapshot: getUniverseSnapshotMock,
		updateUniverse: updateUniverseMock,
		deleteUniverse: deleteUniverseMock,
		createNode: createNodeMock,
		updateNode: updateNodeMock,
		deleteNode: deleteNodeMock,
		createEdge: createEdgeMock,
		updateEdge: updateEdgeMock,
		deleteEdge: deleteEdgeMock,
		searchUniverseNodes: searchUniverseNodesMock
	};
});

import { buildSearchQuery } from '$lib/server/db';
import { GET as listUniversesHandler } from './+server';
import {
	DELETE as deleteUniverseHandler,
	GET as getUniverseHandler,
	PATCH as patchUniverseHandler
} from './[id]/+server';
import { POST as createNodeHandler } from './[id]/nodes/+server';
import {
	DELETE as deleteNodeHandler,
	PATCH as patchNodeHandler
} from './[id]/nodes/[nodeId]/+server';
import { POST as createEdgeHandler } from './[id]/edges/+server';
import {
	DELETE as deleteEdgeHandler,
	PATCH as patchEdgeHandler
} from './[id]/edges/[edgeId]/+server';
import { GET as searchHandler } from './[id]/search/+server';

describe('universe CRUD and FTS search routes', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('lists universes and sanitizes errors', async () => {
		listUniversesMock.mockResolvedValueOnce([
			{ id: 'universe:1', name: 'Test', nodeCount: 2, edgeCount: 1 }
		]);
		const okRes = await listUniversesHandler({} as Parameters<typeof listUniversesHandler>[0]);
		expect(okRes.status).toBe(200);
		expect((await okRes.json()).universes).toHaveLength(1);

		listUniversesMock.mockRejectedValueOnce(new Error('secret password leak'));
		const errRes = await listUniversesHandler({} as Parameters<typeof listUniversesHandler>[0]);
		expect(errRes.status).toBe(500);
		expect(JSON.stringify(await errRes.json())).not.toContain('secret password leak');
	});

	it('validates universe id and handles 404 on GET/PATCH/DELETE', async () => {
		const badGet = await getUniverseHandler({
			params: { id: 'not valid!' }
		} as Parameters<typeof getUniverseHandler>[0]);
		expect(badGet.status).toBe(400);

		getUniverseSnapshotMock.mockResolvedValueOnce(null);
		const missingGet = await getUniverseHandler({
			params: { id: 'universe:missing' }
		} as Parameters<typeof getUniverseHandler>[0]);
		expect(missingGet.status).toBe(404);

		const badPatch = await patchUniverseHandler({
			params: { id: 'universe:1' },
			request: new Request('http://localhost/api/universe/universe:1', {
				method: 'PATCH',
				body: '{bad'
			})
		} as Parameters<typeof patchUniverseHandler>[0]);
		expect(badPatch.status).toBe(400);

		deleteUniverseMock.mockResolvedValueOnce(true);
		const delRes = await deleteUniverseHandler({
			params: { id: 'universe:1' }
		} as Parameters<typeof deleteUniverseHandler>[0]);
		expect(delRes.status).toBe(200);
	});

	it('creates, updates, and deletes scoped nodes', async () => {
		createNodeMock.mockResolvedValueOnce({
			node: {
				id: 'node:location-harbor-1',
				name: 'Harbor',
				category: 'Location',
				description: '',
				position: { x: 0, y: 0 }
			},
			syncedEdges: []
		});
		const created = await createNodeHandler({
			params: { id: 'universe:1' },
			request: new Request('http://localhost', {
				method: 'POST',
				body: JSON.stringify({ name: 'Harbor', category: 'Location', description: 'Port city' })
			})
		} as Parameters<typeof createNodeHandler>[0]);
		expect(created.status).toBe(201);

		updateNodeMock.mockResolvedValueOnce(null);
		const crossUniversePatch = await patchNodeHandler({
			params: { id: 'universe:other', nodeId: 'node:location-harbor-1' },
			request: new Request('http://localhost', {
				method: 'PATCH',
				body: JSON.stringify({ name: 'Hijacked' })
			})
		} as Parameters<typeof patchNodeHandler>[0]);
		expect(crossUniversePatch.status).toBe(404);

		deleteNodeMock.mockResolvedValueOnce(true);
		const deleted = await deleteNodeHandler({
			params: { id: 'universe:1', nodeId: 'node:location-harbor-1' }
		} as Parameters<typeof deleteNodeHandler>[0]);
		expect(deleted.status).toBe(200);
	});

	it('validates and manages scoped edges', async () => {
		const selfEdge = await createEdgeHandler({
			params: { id: 'universe:1' },
			request: new Request('http://localhost', {
				method: 'POST',
				body: JSON.stringify({ source: 'node:a', target: 'node:a' })
			})
		} as Parameters<typeof createEdgeHandler>[0]);
		expect(selfEdge.status).toBe(400);

		createEdgeMock.mockResolvedValueOnce({
			id: 'linked_to:1',
			source: 'node:a',
			target: 'node:b',
			visual_nature: 'Positive',
			relational_context: 'Allies'
		});
		const created = await createEdgeHandler({
			params: { id: 'universe:1' },
			request: new Request('http://localhost', {
				method: 'POST',
				body: JSON.stringify({
					source: 'node:a',
					target: 'node:b',
					visual_nature: 'Positive',
					relational_context: 'Allies'
				})
			})
		} as Parameters<typeof createEdgeHandler>[0]);
		expect(created.status).toBe(201);

		updateEdgeMock.mockResolvedValueOnce({
			id: 'linked_to:1',
			source: 'node:a',
			target: 'node:b',
			visual_nature: 'Negative',
			relational_context: 'Rivals'
		});
		const patched = await patchEdgeHandler({
			params: { id: 'universe:1', edgeId: 'linked_to:1' },
			request: new Request('http://localhost', {
				method: 'PATCH',
				body: JSON.stringify({ visual_nature: 'Negative', relational_context: 'Rivals' })
			})
		} as Parameters<typeof patchEdgeHandler>[0]);
		expect(patched.status).toBe(200);

		deleteEdgeMock.mockResolvedValueOnce(true);
		const deleted = await deleteEdgeHandler({
			params: { id: 'universe:1', edgeId: 'linked_to:1' }
		} as Parameters<typeof deleteEdgeHandler>[0]);
		expect(deleted.status).toBe(200);
	});

	it('constructs parameterized SurrealDB FTS queries and serves search route', async () => {
		const built = buildSearchQuery('universe:1', { q: 'vitreous tide', category: 'Character' });
		expect(built.sql).toContain('payload.biography @@ $q');
		expect(built.sql).toContain('payload.description @@ $q');
		expect(built.sql).toContain('universe = type::record($universeId)');
		expect(built.sql).toContain('category = $category');
		expect(built.params.q).toBe('vitreous tide');
		expect(built.params.category).toBe('Character');

		searchUniverseNodesMock.mockResolvedValueOnce([]);
		const res = await searchHandler({
			params: { id: 'universe:1' },
			url: new URL('http://localhost/api/universe/universe:1/search?q=glass&category=Location')
		} as Parameters<typeof searchHandler>[0]);
		expect(res.status).toBe(200);
		expect(searchUniverseNodesMock).toHaveBeenCalledWith('universe:1', {
			q: 'glass',
			category: 'Location'
		});
	});
});
