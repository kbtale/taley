import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { updateUniverseSchema } from '$lib/schemas/api';
import {
	assertRecordId,
	deleteUniverse,
	getUniverseSnapshot,
	updateUniverse
} from '$lib/server/db';

function parseUniverseId(id: string): string | null {
	try {
		assertRecordId(id, 'universeId');
		return id;
	} catch {
		return null;
	}
}

export const GET: RequestHandler = async ({ params }) => {
	const universeId = parseUniverseId(params.id);
	if (!universeId) {
		return json({ error: 'Invalid universe id' }, { status: 400 });
	}

	try {
		const snapshot = await getUniverseSnapshot(universeId);
		if (!snapshot) {
			return json({ error: 'Universe not found' }, { status: 404 });
		}
		return json(snapshot);
	} catch (error) {
		console.error('Get universe error:', error);
		return json({ error: 'Failed to load universe' }, { status: 500 });
	}
};

export const PATCH: RequestHandler = async ({ params, request }) => {
	const universeId = parseUniverseId(params.id);
	if (!universeId) {
		return json({ error: 'Invalid universe id' }, { status: 400 });
	}

	let rawBody: unknown;
	try {
		rawBody = await request.json();
	} catch {
		return json({ error: 'Invalid JSON request body' }, { status: 400 });
	}

	const parsed = updateUniverseSchema.safeParse(rawBody);
	if (!parsed.success) {
		return json(
			{ error: parsed.error.issues[0]?.message ?? 'Invalid universe update' },
			{ status: 400 }
		);
	}

	try {
		const updated = await updateUniverse(universeId, parsed.data);
		if (!updated) {
			return json({ error: 'Universe not found' }, { status: 404 });
		}
		return json({ universe: updated });
	} catch (error) {
		console.error('Update universe error:', error);
		return json({ error: 'Failed to update universe' }, { status: 500 });
	}
};

export const DELETE: RequestHandler = async ({ params }) => {
	const universeId = parseUniverseId(params.id);
	if (!universeId) {
		return json({ error: 'Invalid universe id' }, { status: 400 });
	}

	try {
		const deleted = await deleteUniverse(universeId);
		if (!deleted) {
			return json({ error: 'Universe not found' }, { status: 404 });
		}
		return json({ deleted: true, id: universeId });
	} catch (error) {
		console.error('Delete universe error:', error);
		return json({ error: 'Failed to delete universe' }, { status: 500 });
	}
};
