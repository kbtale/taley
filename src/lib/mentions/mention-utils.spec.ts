import { describe, expect, it } from 'vitest';
import { createSampleUniverseSnapshot } from '$lib/data/sample-universe';
import {
	findActiveAtQuery,
	formatMentionToken,
	parseTextWithMentions,
	syncLocalMentionEdges
} from './mention-utils';

describe('mention utils', () => {
	it('parses text into plain text and resolved entity pills', () => {
		const snapshot = createSampleUniverseSnapshot();
		const segments = parseTextWithMentions(
			'Charted l!Glass Spire!l alongside c!Maren Solis!c and l!Unknown Reef!l.',
			snapshot.nodes
		);

		const mentions = segments.filter((segment) => segment.type === 'mention');
		expect(mentions).toHaveLength(3);
		expect(mentions[0]?.targetNodeId).toBe('node:location-glass-spire');
		expect(mentions[1]?.targetNodeId).toBe('node:character-maren-solis');
		expect(mentions[2]?.targetNodeId).toBeNull();
	});

	it('detects active @mention queries before cursor and formats tokens', () => {
		expect(findActiveAtQuery('Met @mar', 8)).toEqual({ start: 4, end: 8, query: 'mar' });
		expect(findActiveAtQuery('email@domain.com', 16)).toBeNull();
		expect(formatMentionToken('Maren Solis', 'Character')).toBe('c!Maren Solis!c');
		expect(formatMentionToken('Glass Spire', 'Location')).toBe('l!Glass Spire!l');
	});

	it('syncs new local mention edges without duplicating existing ones', () => {
		const snapshot = createSampleUniverseSnapshot();
		const iora = snapshot.nodes.find((node) => node.name === 'Iora Benn')!;
		const updatedIora = {
			...iora,
			description: `${iora.description} Consults c!Maren Solis!c.`
		};

		const newEdges = syncLocalMentionEdges(updatedIora, snapshot.nodes, snapshot.edges);
		expect(newEdges.some((edge) => edge.target === 'node:character-maren-solis')).toBe(true);
	});
});
