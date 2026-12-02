import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createNodeSchema } from '$lib/schemas/api';
import { assertRecordId, createNode } from '$lib/server/db';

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

	const parsed = createNodeSchema.safeParse(rawBody);
	if (!parsed.success) {
		return json(
			{ error: parsed.error.issues[0]?.message ?? 'Invalid node payload' },
			{ status: 400 }
		);
	}

	try {
		const created = await createNode(params.id, parsed.data);
		if (!created) {
			return json({ error: 'Universe not found' }, { status: 404 });
		}
		return json(created, { status: 201 });
	} catch (error) {
		console.error('Create node error:', error);
		return json({ error: 'Failed to create node' }, { status: 500 });
	}
};
