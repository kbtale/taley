import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createEdgeSchema } from '$lib/schemas/api';
import { assertRecordId, createEdge } from '$lib/server/db';

export const POST: RequestHandler = async ({ params, request }) => {
	try {
		assertRecordId(params.id, 'universeId');
	} catch {
		return json({ error: 'Invalid universe id' }, { status: 400 });
	}

	let rawBody: unknown;
	try {
		rawBody = await request.json();
	} catch {
		return json({ error: 'Invalid JSON request body' }, { status: 400 });
	}

	const parsed = createEdgeSchema.safeParse(rawBody);
	if (!parsed.success) {
		return json(
			{ error: parsed.error.issues[0]?.message ?? 'Invalid edge payload' },
			{ status: 400 }
		);
	}

	try {
		assertRecordId(parsed.data.source, 'source');
		assertRecordId(parsed.data.target, 'target');
	} catch {
		return json({ error: 'Invalid source or target record id' }, { status: 400 });
	}

	try {
		const edge = await createEdge(params.id, parsed.data);
		if (!edge) {
			return json({ error: 'Source or target node not found in universe' }, { status: 404 });
		}
		return json({ edge }, { status: 201 });
	} catch (error) {
		console.error('Create edge error:', error);
		return json({ error: 'Failed to create edge' }, { status: 500 });
	}
};
