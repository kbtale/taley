import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSampleUniverseSnapshot } from '$lib/data/sample-universe';

const { getUniverseSnapshotMock, commitUniverseMutationMock } = vi.hoisted(() => ({
	getUniverseSnapshotMock: vi.fn(),
	commitUniverseMutationMock: vi.fn()
}));

vi.mock('$lib/server/db', async (importOriginal) => {
	const actual = await importOriginal<typeof import('$lib/server/db')>();
	return {
		...actual,
		getUniverseSnapshot: getUniverseSnapshotMock,
		commitUniverseMutation: commitUniverseMutationMock
	};
});

import { POST as mutateHandler } from './+server';
import { POST as commitHandler } from './commit/+server';

describe('mutation api routes', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('returns 400 on invalid json or short mutation instruction', async () => {
		const badJson = await mutateHandler({
			params: { id: 'universe:sample' },
			request: new Request('http://localhost', { method: 'POST', body: '{bad' })
		} as Parameters<typeof mutateHandler>[0]);
		expect(badJson.status).toBe(400);

		const shortInstr = await mutateHandler({
			params: { id: 'universe:sample' },
			request: new Request('http://localhost', {
				method: 'POST',
				body: JSON.stringify({ instruction: 'hi' })
			})
		} as Parameters<typeof mutateHandler>[0]);
		expect(shortInstr.status).toBe(400);
	});

	it('proposes local preview mutations when localContext is supplied', async () => {
		const snapshot = createSampleUniverseSnapshot();
		const res = await mutateHandler({
			params: { id: snapshot.universe.id },
			request: new Request('http://localhost', {
				method: 'POST',
				body: JSON.stringify({
					instruction: 'Tomas Verne imposes an emergency glass tax on Port Halcyon.',
					localContext: {
						universe: snapshot.universe,
						nodes: snapshot.nodes,
						edges: snapshot.edges
					}
				})
			})
		} as Parameters<typeof mutateHandler>[0]);

		expect(res.status).toBe(200);
		const body = await res.json();
		expect(body.mutation.diffs.length).toBeGreaterThan(0);
		expect(getUniverseSnapshotMock).not.toHaveBeenCalled();
	});

	it('commits selective accepted diffs via /mutate/commit', async () => {
		commitUniverseMutationMock.mockResolvedValueOnce({
			updatedNodes: [],
			createdNodes: [],
			createdEdges: [],
			deletedNodeIds: [],
			event: { id: 'e1', type: 'mutation', name: 'Mutation', message: 'Applied', timestamp: 1 }
		});

		const res = await commitHandler({
			params: { id: 'universe:sample' },
			request: new Request('http://localhost', {
				method: 'POST',
				body: JSON.stringify({
					description: 'Selective update',
					diffs: [
						{
							id: 'd1',
							nodeId: 'node:1',
							nodeName: 'Maren Solis',
							field: 'payload.psychology.moral_alignment',
							oldValue: 'Lawful Neutral',
							newValue: 'Neutral Good',
							accepted: true
						},
						{
							id: 'd2',
							nodeId: 'node:2',
							nodeName: 'Tomas Verne',
							field: 'description',
							oldValue: 'Envoy',
							newValue: 'Exiled Envoy',
							accepted: false
						}
					]
				})
			})
		} as Parameters<typeof commitHandler>[0]);

		expect(res.status).toBe(200);
		expect(commitUniverseMutationMock).toHaveBeenCalledTimes(1);
	});
});
