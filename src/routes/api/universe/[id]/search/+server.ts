import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { searchQuerySchema } from '$lib/schemas/api';
import { assertRecordId, searchUniverseNodes } from '$lib/server/db';

export const GET: RequestHandler = async ({ params, url }) => {
	try {
		assertRecordId(params.id, 'universeId');
	} catch {
		return json({ error: 'Invalid universe id' }, { status: 400 });
	}

	const parsed = searchQuerySchema.safeParse({
		q: url.searchParams.get('q') ?? '',
		category: url.searchParams.get('category') ?? 'All'
	});

	if (!parsed.success) {
		return json(
			{ error: parsed.error.issues[0]?.message ?? 'Invalid search parameters' },
			{ status: 400 }
		);
	}

	try {
		const nodes = await searchUniverseNodes(params.id, parsed.data);
		return json({ nodes, query: parsed.data.q, category: parsed.data.category });
	} catch (error) {
		console.error('Search universe nodes error:', error);
		return json({ error: 'Failed to search universe' }, { status: 500 });
	}
};
