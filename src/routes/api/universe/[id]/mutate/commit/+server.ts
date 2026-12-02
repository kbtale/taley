import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { mutationCommitRequestSchema } from '$lib/schemas/mutation';
import { assertRecordId, commitUniverseMutation } from '$lib/server/db';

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

	const parsed = mutationCommitRequestSchema.safeParse(rawBody);
	if (!parsed.success) {
		return json(
			{ error: parsed.error.issues[0]?.message ?? 'Invalid mutation commit payload' },
			{ status: 400 }
		);
	}

	try {
		const committed = await commitUniverseMutation(params.id, parsed.data);
		if (!committed) {
			return json({ error: 'Universe not found' }, { status: 404 });
		}
		return json(committed);
	} catch (error) {
		console.error('Commit mutation error:', error);
		return json({ error: 'Failed to commit world mutation' }, { status: 500 });
	}
};
