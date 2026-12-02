import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { envState } = vi.hoisted(() => ({
	envState: {
		OPENROUTER_API_KEY: 'sk-or-test-key',
		APP_URL: 'http://localhost:5173',
		APP_NAME: 'Taley'
	} as Record<string, string | undefined>
}));

vi.mock('$env/dynamic/private', () => ({
	env: envState
}));

import { requestTaleyAIMarkdown } from './ai';

describe('requestTaleyAIMarkdown', () => {
	const originalFetch = globalThis.fetch;

	beforeEach(() => {
		envState.OPENROUTER_API_KEY = 'sk-or-test-key';
		envState.APP_URL = 'http://localhost:5173';
		envState.APP_NAME = 'Taley';
	});

	afterEach(() => {
		globalThis.fetch = originalFetch;
		vi.restoreAllMocks();
	});

	it('fails fast when OPENROUTER_API_KEY is missing or a placeholder', async () => {
		const fetchMock = vi.fn();
		globalThis.fetch = fetchMock as unknown as typeof fetch;

		envState.OPENROUTER_API_KEY = '';
		await expect(requestTaleyAIMarkdown({ prompt: 'test', retries: 2 })).rejects.toThrow(
			/OPENROUTER_API_KEY/i
		);
		expect(fetchMock).not.toHaveBeenCalled();

		envState.OPENROUTER_API_KEY = 'your_openrouter_api_key_here';
		await expect(requestTaleyAIMarkdown({ prompt: 'test', retries: 2 })).rejects.toThrow(
			/OPENROUTER_API_KEY/i
		);
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it('does not retry non-retryable 401 or 400 errors', async () => {
		const fetchMock = vi.fn().mockResolvedValue(new Response('Unauthorized', { status: 401 }));
		globalThis.fetch = fetchMock as unknown as typeof fetch;

		await expect(requestTaleyAIMarkdown({ prompt: 'test', retries: 3 })).rejects.toThrow(/401/);
		expect(fetchMock).toHaveBeenCalledTimes(1);
	});
});
