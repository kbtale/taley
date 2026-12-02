import { beforeEach, describe, expect, it, vi } from 'vitest';

const { generateUniverseByAlgorithmMock, persistUniverseSeedMock } = vi.hoisted(() => ({
	generateUniverseByAlgorithmMock: vi.fn(),
	persistUniverseSeedMock: vi.fn()
}));

vi.mock('$lib/server/generation/orchestrator', () => ({
	generateUniverseByAlgorithm: generateUniverseByAlgorithmMock
}));

vi.mock('$lib/server/db', () => ({
	persistUniverseSeed: persistUniverseSeedMock
}));

import { POST } from './+server';

function makeEvent(body: string) {
	return {
		request: new Request('http://localhost/api/universe/seed', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body
		})
	} as Parameters<typeof POST>[0];
}

describe('POST /api/universe/seed', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('returns 400 on malformed json', async () => {
		const response = await POST(makeEvent('{invalid json'));
		expect(response.status).toBe(400);
		const payload = await response.json();
		expect(payload.error).toBeTruthy();
	});

	it('returns 400 on whitespace-only or too-short premise', async () => {
		const response = await POST(makeEvent(JSON.stringify({ premise: '   ' })));
		expect(response.status).toBe(400);
	});

	it('returns 400 on oversized premise', async () => {
		const response = await POST(makeEvent(JSON.stringify({ premise: 'a'.repeat(1501) })));
		expect(response.status).toBe(400);
	});

	it('returns 400 on invalid complexity', async () => {
		const response = await POST(
			makeEvent(JSON.stringify({ premise: 'A floating brass city', complexity: 'extreme' }))
		);
		expect(response.status).toBe(400);
	});

	it('sanitizes internal error details on 500 responses', async () => {
		generateUniverseByAlgorithmMock.mockRejectedValueOnce(
			new Error('Database credentials root:secret failed at tcp://10.0.0.5:8000')
		);
		const response = await POST(
			makeEvent(JSON.stringify({ premise: 'A floating brass city', complexity: 'low' }))
		);
		expect(response.status).toBe(500);
		const payload = await response.json();
		expect(JSON.stringify(payload)).not.toContain('root:secret');
		expect(JSON.stringify(payload)).not.toContain('10.0.0.5');
	});
});
