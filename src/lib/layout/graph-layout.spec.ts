import { describe, expect, it } from 'vitest';
import { computeInitialLayout } from './graph-layout';

describe('computeInitialLayout', () => {
	it('produces deterministic non-overlapping coordinates grouped by category', () => {
		const input = [
			{ id: 'node:character-a', category: 'Character' },
			{ id: 'node:character-b', category: 'Character' },
			{ id: 'node:location-a', category: 'Location' },
			{ id: 'node:collective-a', category: 'Collective' },
			{ id: 'node:event-a', category: 'Event' },
			{ id: 'node:artifact-a', category: 'Artifact' }
		];

		const first = computeInitialLayout(input);
		const second = computeInitialLayout(input);
		expect(Object.fromEntries(first)).toEqual(Object.fromEntries(second));

		const coordKeys = new Set<string>();
		for (const pos of first.values()) {
			expect(Number.isFinite(pos.x)).toBe(true);
			expect(Number.isFinite(pos.y)).toBe(true);
			coordKeys.add(`${pos.x}:${pos.y}`);
		}
		expect(coordKeys.size).toBe(input.length);
	});
});
