import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { mutationRequestSchema } from '$lib/schemas/mutation';
import { assertRecordId, getUniverseSnapshot } from '$lib/server/db';
import { proposeUniverseMutation } from '$lib/server/mutation';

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

	const parsed = mutationRequestSchema.safeParse(rawBody);
	if (!parsed.success) {
		return json(
			{ error: parsed.error.issues[0]?.message ?? 'Invalid mutation request' },
			{ status: 400 }
		);
	}

	try {
		let universe = parsed.data.localContext?.universe ?? null;
		let nodes = parsed.data.localContext?.nodes ?? null;
		let edges = parsed.data.localContext?.edges ?? null;

		if (!universe || !nodes || !edges) {
			const snapshot = await getUniverseSnapshot(params.id);
			if (!snapshot) {
				return json({ error: 'Universe not found' }, { status: 404 });
			}
			universe = snapshot.universe;
			nodes = snapshot.nodes;
			edges = snapshot.edges;
		}

		const result = await proposeUniverseMutation({
			universe,
			nodes,
			edges,
			request: parsed.data
		});

		return json({
			mode: result.mode,
			mutation: result.mutation
		});
	} catch (error) {
		console.error('Propose mutation error:', error);
		return json({ error: 'Failed to propose world mutation' }, { status: 500 });
	}
};
