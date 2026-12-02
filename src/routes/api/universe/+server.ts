import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { listUniverses } from '$lib/server/db';

export const GET: RequestHandler = async () => {
	try {
		const universes = await listUniverses();
		return json({ universes });
	} catch (error) {
		console.error('List universes error:', error);
		return json({ error: 'Failed to load universes' }, { status: 500 });
	}
};
