import { describe, expect, it } from 'vitest';
import { buildNodeId, buildUniverseId, buildUnknownNodeId } from './generation-ids';

describe('generation ids', () => {
	it('builds deterministic universe ids', () => {
		const first = buildUniverseId('Ashen Crown', 'A volcanic archipelago');
		const second = buildUniverseId('Ashen Crown', 'A volcanic archipelago');
		expect(first).toBe(second);
		expect(first.startsWith('universe:ashen-crown-')).toBe(true);
	});

	it('scopes node ids per universe to prevent cross-universe collisions', () => {
		const idInA = buildNodeId('universe:alpha-1', 'location', 'Iron Citadel', 0);
		const idInB = buildNodeId('universe:beta-2', 'location', 'Iron Citadel', 0);
		expect(idInA).not.toBe(idInB);
		expect(idInA.startsWith('node:location-iron-citadel-')).toBe(true);
	});

	it('scopes unknown node ids per universe', () => {
		const idInA = buildUnknownNodeId('universe:alpha-1', 'Old King', 'old king');
		const idInB = buildUnknownNodeId('universe:beta-2', 'Old King', 'old king');
		expect(idInA).not.toBe(idInB);
		expect(idInA.startsWith('node:unknown-old-king-')).toBe(true);
	});
});
