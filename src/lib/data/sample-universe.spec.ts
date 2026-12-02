import { describe, expect, it } from 'vitest';
import { createSampleUniverseSnapshot, SAMPLE_UNIVERSE_ID } from './sample-universe';

describe('sample universe snapshot', () => {
	it('provides a valid interconnected multi-category world', () => {
		const snapshot = createSampleUniverseSnapshot();
		expect(snapshot.universe.id).toBe(SAMPLE_UNIVERSE_ID);
		expect(snapshot.nodes.length).toBeGreaterThanOrEqual(14);
		expect(snapshot.edges.length).toBeGreaterThanOrEqual(14);

		const categories = new Set(snapshot.nodes.map((node) => node.category));
		expect(categories.has('Character')).toBe(true);
		expect(categories.has('Location')).toBe(true);
		expect(categories.has('Collective')).toBe(true);
		expect(categories.has('Event')).toBe(true);
		expect(categories.has('Phenomenon')).toBe(true);
		expect(categories.has('Concept')).toBe(true);
		expect(categories.has('Artifact')).toBe(true);

		const nodeIds = new Set(snapshot.nodes.map((node) => node.id));
		for (const edge of snapshot.edges) {
			expect(nodeIds.has(edge.source)).toBe(true);
			expect(nodeIds.has(edge.target)).toBe(true);
			expect(edge.source).not.toBe(edge.target);
			expect(edge.visual_nature).toBeTruthy();
			expect(edge.relational_context).toBeTruthy();
		}
	});

	it('returns isolated clones on repeated invocations', () => {
		const first = createSampleUniverseSnapshot();
		const second = createSampleUniverseSnapshot();
		first.nodes[0]!.name = 'Mutated';
		expect(second.nodes[0]!.name).not.toBe('Mutated');
	});
});
