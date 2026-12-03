import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { envState } = vi.hoisted(() => ({
	envState: {
		GEMINI_API_KEY: '',
		GOOGLE_AI_API_KEY: '',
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
		envState.GEMINI_API_KEY = '';
		envState.GOOGLE_AI_API_KEY = '';
		envState.OPENROUTER_API_KEY = 'sk-or-test-key';
		envState.APP_URL = 'http://localhost:5173';
		envState.APP_NAME = 'Taley';
	});

	afterEach(() => {
		globalThis.fetch = originalFetch;
		vi.restoreAllMocks();
	});

	it('fails fast when no valid AI API key is configured', async () => {
		const fetchMock = vi.fn();
		globalThis.fetch = fetchMock as unknown as typeof fetch;

		envState.OPENROUTER_API_KEY = '';
		await expect(requestTaleyAIMarkdown({ prompt: 'test', retries: 2 })).rejects.toThrow(
			/GEMINI_API_KEY.*OPENROUTER_API_KEY/i
		);
		expect(fetchMock).not.toHaveBeenCalled();

		envState.OPENROUTER_API_KEY = 'your_openrouter_api_key_here';
		await expect(requestTaleyAIMarkdown({ prompt: 'test', retries: 2 })).rejects.toThrow(
			/GEMINI_API_KEY.*OPENROUTER_API_KEY/i
		);
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it('routes directly to Google AI Gemini endpoint when GEMINI_API_KEY is set', async () => {
		envState.GEMINI_API_KEY = 'AIzaSyTestGoogleKey';
		envState.OPENROUTER_API_KEY = '';
		const fetchMock = vi.fn().mockResolvedValue(
			new Response(
				JSON.stringify({
					choices: [{ message: { content: '## Universe\n```json\n{}\n```' } }]
				}),
				{ status: 200 }
			)
		);
		globalThis.fetch = fetchMock as unknown as typeof fetch;

		const result = await requestTaleyAIMarkdown({ prompt: 'Create a world' });
		expect(result).toContain('## Universe');
		expect(fetchMock).toHaveBeenCalledTimes(1);
		const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
		expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions');
		expect(JSON.parse(String(init.body)).model).toBe('gemini-2.5-flash');
	});

	it('supports GOOGLE_AI_API_KEY alias', async () => {
		envState.GOOGLE_AI_API_KEY = 'AIzaSyAliasKey';
		envState.OPENROUTER_API_KEY = '';
		const fetchMock = vi.fn().mockResolvedValue(
			new Response(
				JSON.stringify({
					choices: [{ message: { content: 'ok' } }]
				}),
				{ status: 200 }
			)
		);
		globalThis.fetch = fetchMock as unknown as typeof fetch;

		const result = await requestTaleyAIMarkdown({ prompt: 'ping' });
		expect(result).toBe('ok');
		const [url] = fetchMock.mock.calls[0] as [string];
		expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions');
	});

	it('does not retry non-retryable 401 or 400 errors', async () => {
		const fetchMock = vi.fn().mockResolvedValue(new Response('Unauthorized', { status: 401 }));
		globalThis.fetch = fetchMock as unknown as typeof fetch;

		await expect(requestTaleyAIMarkdown({ prompt: 'test', retries: 3 })).rejects.toThrow(/401/);
		expect(fetchMock).toHaveBeenCalledTimes(1);
	});
});
