import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { updateNodeSchema } from '$lib/schemas/api';
import { assertRecordId, deleteNode, updateNode } from '$lib/server/db';

function validateIds(universeId: string, nodeId: string): boolean {
	try {
		assertRecordId(universeId, 'universeId');
		assertRecordId(nodeId, 'nodeId');
		return true;
	} catch {
		return false;
	}
}

export const PATCH: RequestHandler = async ({ params, request }) => {
	if (!validateIds(params.id, params.nodeId)) {
		return json({ error: 'Invalid universe or node id' }, { status: 400 });
	}

	let rawBody: unknown;
	try {
		rawBody = await request.json();
	} catch {
		return json({ error: 'Invalid JSON request body' }, { status: 400 });
	}

	const parsed = updateNodeSchema.safeParse(rawBody);
	if (!parsed.success) {
		return json(
			{ error: parsed.error.issues[0]?.message ?? 'Invalid node update' },
			{ status: 400 }
		);
	}

	try {
		const result = await updateNode(params.id, params.nodeId, parsed.data);
		if (!result) {
			return json({ error: 'Node not found in universe' }, { status: 404 });
		}
		return json(result);
	} catch (error) {
		console.error('Update node error:', error);
		return json({ error: 'Failed to update node' }, { status: 500 });
	}
};

export const DELETE: RequestHandler = async ({ params }) => {
	if (!validateIds(params.id, params.nodeId)) {
		return json({ error: 'Invalid universe or node id' }, { status: 400 });
	}

	try {
		const deleted = await deleteNode(params.id, params.nodeId);
		if (!deleted) {
			return json({ error: 'Node not found in universe' }, { status: 404 });
		}
		return json({ deleted: true, id: params.nodeId });
	} catch (error) {
		console.error('Delete node error:', error);
		return json({ error: 'Failed to delete node' }, { status: 500 });
	}
};
