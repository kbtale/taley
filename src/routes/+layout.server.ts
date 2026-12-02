import { getDb } from '$lib/server/db';
import type { LayoutServerLoad } from './$types';

const DB_PROBE_TIMEOUT_MS = 800;

export const load: LayoutServerLoad = async () => {
	try {
		const db = await Promise.race([
			getDb(),
			new Promise<never>((_, reject) =>
				setTimeout(() => reject(new Error('DB probe timeout')), DB_PROBE_TIMEOUT_MS)
			)
		]);
		return {
			dbStatus: db.status
		};
	} catch {
		return {
			dbStatus: 'disconnected'
		};
	}
};
