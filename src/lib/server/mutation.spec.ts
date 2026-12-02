import { describe, expect, it } from 'vitest';
import { createSampleUniverseSnapshot } from '$lib/data/sample-universe';
import {
	aiMutationProposalSchema,
	mutationCommitRequestSchema,
	mutationRequestSchema
} from '$lib/schemas/mutation';
import { applyNestedFieldPatch, buildLocalMutationProposal, readNestedField } from './mutation';

describe('world mutation engine', () => {
	it('reads and updates arbitrary nested character and generic payload paths', () => {
		const snapshot = createSampleUniverseSnapshot();
		const maren = snapshot.nodes.find((node) => node.name === 'Maren Solis')!;

		expect(readNestedField(maren, 'payload.psychology.moral_alignment')).toBe('Lawful Neutral');
		expect(readNestedField(maren, 'payload.biography')).toContain('Glass Spire');

		const aligned = applyNestedFieldPatch(
			maren,
			'payload.psychology.moral_alignment',
			'Chaotic Good'
		);
		expect(readNestedField(aligned, 'payload.psychology.moral_alignment')).toBe('Chaotic Good');
		expect(readNestedField(maren, 'payload.psychology.moral_alignment')).toBe('Lawful Neutral');

		const tagged = applyNestedFieldPatch(
			aligned,
			'payload.dynamic_attributes',
			'hydrographer, rebel, tide-reader'
		);
		expect((tagged.payload as { dynamic_attributes: string[] }).dynamic_attributes).toEqual([
			'hydrographer',
			'rebel',
			'tide-reader'
		]);
	});

	it('builds deterministic local preview diffs targeting mentioned nodes', () => {
		const snapshot = createSampleUniverseSnapshot();
		const proposal = buildLocalMutationProposal(
			'Maren Solis publishes the secret Glass Spire tide logs.',
			snapshot.nodes,
			snapshot.edges
		);

		expect(proposal.diffs.length).toBeGreaterThan(0);
		expect(proposal.diffs.every((diff) => diff.accepted)).toBe(true);
		expect(proposal.affectedNodes).toContain('node:character-maren-solis');
	});

	it('validates mutation request, AI proposal, and commit schemas', () => {
		expect(mutationRequestSchema.safeParse({ instruction: 'no' }).success).toBe(false);
		expect(
			mutationRequestSchema.safeParse({
				instruction: 'A sudden quake cracks the Sunken Cisterns'
			}).success
		).toBe(true);

		expect(
			aiMutationProposalSchema.safeParse({
				summary: 'Harbor walls fracture',
				nodeUpdates: [
					{
						nodeId: 'node:location-port-halcyon',
						field: 'description',
						newValue: 'Cracked harbor'
					}
				]
			}).success
		).toBe(true);

		expect(
			mutationCommitRequestSchema.safeParse({
				description: 'Quake hits harbor',
				diffs: [
					{
						id: 'd1',
						nodeId: 'node:location-port-halcyon',
						nodeName: 'Port Halcyon',
						field: 'description',
						oldValue: 'Old',
						newValue: 'New',
						accepted: true
					}
				]
			}).success
		).toBe(true);
	});
});
