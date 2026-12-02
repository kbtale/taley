import { env } from '$env/dynamic/private';

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';

const TALEY_CORE_RULES = `
# Taley Storyboard Rules
The info in this file is meant to be handled in ENGLISH.

1. Any element on the board must have: id, name, category, and payload.
2. CATEGORIES: 'Character', 'Collective', 'Location', 'Event', 'Artifact', 'Concept', 'Phenomenon', 'Unknown'.
3. CHARACTERS: Must include identity (name, age, species, gender), appearance (description, clothing, modifications), psychology (mbti, enneagram, big5, moral_alignment), biography, and dynamic_attributes.
4. Big 5 scores MUST be integers from 1 to 100.
5. dynamic_attributes must be a flat array of strings (tags).

RESPONSE FORMATS:
- Format 1 (Seed): Tuple lines grouped under Markdown headings.
- Format 2 (Mutation): Structured JSON ripple-effect proposals with concrete before/after diffs.
`;

class NonRetryableAIError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'NonRetryableAIError';
	}
}

function getValidatedApiKey(): string {
	const apiKey = env.OPENROUTER_API_KEY?.trim() ?? '';
	if (
		!apiKey ||
		/^your[_-]/i.test(apiKey) ||
		/placeholder/i.test(apiKey) ||
		/changeme/i.test(apiKey)
	) {
		throw new NonRetryableAIError(
			'OPENROUTER_API_KEY is missing or still set to a placeholder value.'
		);
	}
	return apiKey;
}

export async function requestTaleyAIMarkdown(options: {
	prompt: string;
	model?: string;
	maxTokens?: number;
	retries?: number;
	formatInstruction?: string;
}): Promise<string> {
	const apiKey = getValidatedApiKey();
	const appUrl = env.APP_URL?.trim() || 'http://localhost:5173';
	const appName = env.APP_NAME?.trim() || 'Taley';

	const {
		prompt,
		model = 'google/gemini-3.1-flash-lite-preview',
		maxTokens = 8000,
		retries = 3,
		formatInstruction = 'Return ONLY markdown with strict section headings and fenced code blocks.'
	} = options;

	const body = JSON.stringify({
		model,
		messages: [
			{ role: 'system', content: `${TALEY_CORE_RULES}\n${formatInstruction}` },
			{ role: 'user', content: prompt }
		],
		max_tokens: maxTokens
	});

	let attempt = 0;
	while (attempt <= retries) {
		const controller = new AbortController();
		const timeoutId = setTimeout(() => controller.abort(), 45000);

		try {
			const response = await fetch(OPENROUTER_URL, {
				method: 'POST',
				headers: {
					Authorization: `Bearer ${apiKey}`,
					'HTTP-Referer': appUrl,
					'X-Title': appName,
					'Content-Type': 'application/json'
				},
				body,
				signal: controller.signal
			});

			if (!response.ok) {
				if (response.status === 429 || response.status === 408 || response.status >= 500) {
					if (attempt >= retries) {
						throw new Error(`OpenRouter error ${response.status}: ${await response.text()}`);
					}
					attempt++;
					const delay = Math.pow(2, attempt) * 1000;
					await new Promise((res) => setTimeout(res, delay));
					continue;
				}
				throw new NonRetryableAIError(
					`OpenRouter error ${response.status}: ${await response.text()}`
				);
			}

			const data = await response.json();
			const content = data.choices?.[0]?.message?.content;
			if (!content) {
				throw new Error('Empty AI response');
			}

			return String(content);
		} catch (error: unknown) {
			if (error instanceof NonRetryableAIError) {
				throw error;
			}
			if (error instanceof Error && error.name === 'AbortError') {
				throw new Error('Request timeout', { cause: error });
			}
			if (attempt >= retries) {
				throw error;
			}
			attempt++;
		} finally {
			clearTimeout(timeoutId);
		}
	}

	throw new Error('Max retries reached');
}
