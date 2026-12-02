import { json } from '@sveltejs/kit';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import { generationComplexitySchema } from '$lib/schemas/generation';
import { generateUniverseByAlgorithm } from '$lib/server/generation/orchestrator';
import { persistUniverseSeed } from '$lib/server/db';

const seedRequestSchema = z.object({
	premise: z
		.string()
		.trim()
		.min(3, 'Premise must be at least 3 characters')
		.max(1500, 'Premise must be at most 1500 characters'),
	complexity: generationComplexitySchema.default('medium')
});

export const POST: RequestHandler = async ({ request }) => {
	const runId = crypto.randomUUID();
	let rawBody: unknown;

	try {
		rawBody = await request.json();
	} catch {
		return json({ runId, error: 'Invalid JSON request body' }, { status: 400 });
	}

	const parsed = seedRequestSchema.safeParse(rawBody);
	if (!parsed.success) {
		const issue = parsed.error.issues[0]?.message ?? 'Invalid seed request';
		return json({ runId, error: issue }, { status: 400 });
	}

	try {
		const { premise, complexity } = parsed.data;
		const seedData = await generateUniverseByAlgorithm({ premise, complexity, runId });
		const { universeId, positions } = await persistUniverseSeed(seedData);

		return json({
			runId,
			universeId,
			positions,
			...seedData
		});
	} catch (err: unknown) {
		console.error(`Synthesis Error [${runId}]:`, err);
		return json(
			{
				runId,
				error: 'Failed to generate universe'
			},
			{ status: 500 }
		);
	}
};
