import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { updateEdgeSchema } from '$lib/schemas/api';
import { assertRecordId, deleteEdge, updateEdge } from '$lib/server/db';

function validateIds(universeId: string, edgeId: string): boolean {
	try {
		assertRecordId(universeId, 'universeId');
		assertRecordId(edgeId, 'edgeId');
		return true;
	} catch {
		return false;
	}
}

export const PATCH: RequestHandler = async ({ params, request }) => {
	if (!validateIds(params.id, params.edgeId)) {
		return json({ error: 'Invalid universe or edge id' }, { status: 400 });
	}

	let rawBody: unknown;
	try {
		rawBody = await request.json();
	} catch {
		return json({ error: 'Invalid JSON request body' }, { status: 400 });
	}

	const parsed = updateEdgeSchema.safeParse(rawBody);
	if (!parsed.success) {
		return json(
			{ error: parsed.error.issues[0]?.message ?? 'Invalid edge update' },
			{ status: 400 }
		);
	}

	try {
		const edge = await updateEdge(params.id, params.edgeId, parsed.data);
		if (!edge) {
			return json({ error: 'Edge not found in universe' }, { status: 404 });
		}
		return json({ edge });
	} catch (error) {
		console.error('Update edge error:', error);
		return json({ error: 'Failed to update edge' }, { status: 500 });
	}
};

export const DELETE: RequestHandler = async ({ params }) => {
	if (!validateIds(params.id, params.edgeId)) {
		return json({ error: 'Invalid universe or edge id' }, { status: 400 });
	}

	try {
		const deleted = await deleteEdge(params.id, params.edgeId);
		if (!deleted) {
			return json({ error: 'Edge not found in universe' }, { status: 404 });
		}
		return json({ deleted: true, id: params.edgeId });
	} catch (error) {
		console.error('Delete edge error:', error);
		return json({ error: 'Failed to delete edge' }, { status: 500 });
	}
};
