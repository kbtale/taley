import { describe, expect, it } from 'vitest';
import { createSampleUniverseSnapshot } from '$lib/data/sample-universe';
import {
	buildObsidianVaultFiles,
	buildWorldBibleMarkdown,
	convertMentionsToWikiLinks,
	createZipArchive,
	sanitizeFilename
} from './world-bible';

describe('world bible exporter', () => {
	it('sanitizes filenames against path traversal and illegal characters', () => {
		expect(sanitizeFilename('../../etc/passwd')).toBe('etcpasswd');
		expect(sanitizeFilename('Port: Halcyon?')).toBe('Port Halcyon');
		expect(sanitizeFilename('   ')).toBe('Untitled');
	});

	it('converts mention tokens into Obsidian WikiLinks', () => {
		expect(convertMentionsToWikiLinks("Visited l!Glass Spire!l and c!Maren Solis!c's deck.")).toBe(
			"Visited [[Glass Spire]] and [[Maren Solis]]'s deck."
		);
	});

	it('builds a structured Markdown World Bible and valid Obsidian ZIP archive', () => {
		const snapshot = createSampleUniverseSnapshot();
		const markdown = buildWorldBibleMarkdown(snapshot.universe, snapshot.nodes, snapshot.edges);
		expect(markdown).toContain('# Salt & Glass Archipelago');
		expect(markdown).toContain('## Characters');
		expect(markdown).toContain('### Maren Solis');
		expect(markdown).toContain('| Trait | Score |');
		expect(markdown).toContain('## Relationship Index');

		const files = buildObsidianVaultFiles(snapshot.universe, snapshot.nodes, snapshot.edges);
		expect(files['00-Overview.md']).toContain('Salt & Glass Archipelago');
		expect(files['Characters/Maren Solis.md']).toContain('[[Glass Spire]]');

		const zip = createZipArchive(files);
		expect(zip[0]).toBe(0x50);
		expect(zip[1]).toBe(0x4b);
		expect(zip[2]).toBe(0x03);
		expect(zip[3]).toBe(0x04);
		expect(zip.length).toBeGreaterThan(1000);
	});
});
