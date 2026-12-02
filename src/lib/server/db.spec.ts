import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { assertSurrealQueryOk } from './db';

describe('surrealdb fts schema and error checks', () => {
	it('defines taley_analyzer with valid tokenizers and filters in surreal/fts.surql', () => {
		const ftsSql = readFileSync(new URL('../../../surreal/fts.surql', import.meta.url), 'utf8');
		expect(ftsSql).toContain('TOKENIZERS blank, class');
		expect(ftsSql).toContain('FILTERS lowercase, ascii, snowball(english)');
		expect(ftsSql).not.toMatch(/TOKENIZERS\s+snowball/i);
	});

	it('throws when any SurrealDB query statement returns status ERR', () => {
		expect(() =>
			assertSurrealQueryOk(
				[
					{ status: 'OK', result: [] },
					{ status: 'ERR', result: 'Invalid field assertion' }
				],
				'create_node'
			)
		).toThrow(/create_node.*Invalid field assertion/);
	});

	it('passes when all SurrealDB query statements succeed', () => {
		expect(() =>
			assertSurrealQueryOk([{ status: 'OK', result: [{ id: 'node:1' }] }], 'select_nodes')
		).not.toThrow();
	});
});
