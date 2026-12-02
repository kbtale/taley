import { describe, expect, it } from 'vitest';
import {
	createEdgeSchema,
	createNodeSchema,
	searchQuerySchema,
	updateEdgeSchema,
	updateNodeSchema,
	updateUniverseSchema
} from './api';

describe('api schemas', () => {
	it('rejects empty universe updates and accepts valid patches', () => {
		expect(updateUniverseSchema.safeParse({}).success).toBe(false);
		expect(
			updateUniverseSchema.safeParse({
				name: 'Ashen Reach',
				constraints: ['Iron rusts in mist']
			}).success
		).toBe(true);
	});

	it('validates node creation and partial updates', () => {
		expect(
			createNodeSchema.safeParse({
				name: 'Glass Spire',
				category: 'Location',
				description: 'Coastal observatory'
			}).success
		).toBe(true);
		expect(createNodeSchema.safeParse({ name: '', category: 'Location' }).success).toBe(false);
		expect(updateNodeSchema.safeParse({}).success).toBe(false);
		expect(updateNodeSchema.safeParse({ position: { x: 120, y: 240 } }).success).toBe(true);
	});

	it('rejects self-referencing edges and validates edge updates', () => {
		expect(
			createEdgeSchema.safeParse({
				source: 'node:1',
				target: 'node:1'
			}).success
		).toBe(false);
		expect(
			createEdgeSchema.safeParse({
				source: 'node:1',
				target: 'node:2',
				visual_nature: 'Positive',
				relational_context: 'Allies'
			}).success
		).toBe(true);
		expect(updateEdgeSchema.safeParse({}).success).toBe(false);
	});

	it('normalizes search query defaults', () => {
		const parsed = searchQuerySchema.parse({});
		expect(parsed).toEqual({ q: '', category: 'All' });
	});
});
