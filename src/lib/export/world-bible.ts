import type { AppEdge, AppNode, NodeCategory, Universe } from '$lib/state/types.js';

const MENTION_TOKEN_REGEX = /([a-z])!([^!]+)!\1('s)?/g;

const CATEGORY_ORDER: NodeCategory[] = [
	'Character',
	'Location',
	'Collective',
	'Event',
	'Phenomenon',
	'Concept',
	'Artifact',
	'Unknown'
];

const FOLDER_BY_CATEGORY: Record<NodeCategory, string> = {
	Character: 'Characters',
	Location: 'Locations',
	Collective: 'Collectives',
	Event: 'Events',
	Phenomenon: 'Phenomena',
	Concept: 'Concepts',
	Artifact: 'Artifacts',
	Unknown: 'Unknown'
};

export function sanitizeFilename(name: string): string {
	const cleaned = name
		.replace(/\.\./g, '')
		.replace(/[<>:"/\\|?*]/g, '')
		.replace(/\s+/g, ' ')
		.trim();
	return cleaned.length > 0 ? cleaned.slice(0, 80) : 'Untitled';
}

export function convertMentionsToWikiLinks(text: string): string {
	return text.replace(
		MENTION_TOKEN_REGEX,
		(_match, _initial, rawName: string, possessive?: string) => {
			const cleanName = rawName.trim();
			if (!cleanName) return '';
			return `[[${cleanName}]]${possessive ?? ''}`;
		}
	);
}

function escapeYaml(value: string): string {
	return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

function getAttributes(node: AppNode): string[] {
	const attrs = node.payload?.dynamic_attributes;
	if (!Array.isArray(attrs)) return [];
	return attrs.filter((tag): tag is string => typeof tag === 'string' && tag.trim().length > 0);
}

function renderCharacterDetails(node: AppNode, useWikiLinks: boolean): string[] {
	const lines: string[] = [];
	const payload = node.payload as
		| {
				identity?: Record<string, string | number>;
				appearance?: { description?: string; clothing?: string; modifications?: string };
				psychology?: {
					mbti?: string;
					enneagram?: string;
					moral_alignment?: string;
					big5?: Record<string, number>;
				};
				biography?: string;
		  }
		| undefined;

	if (!payload) return lines;

	if (payload.identity) {
		const parts = Object.entries(payload.identity).map(([k, v]) => `**${k}:** ${v}`);
		if (parts.length > 0) {
			lines.push(parts.join(' · '));
			lines.push('');
		}
	}

	if (payload.appearance) {
		const appearanceParts = [
			payload.appearance.description,
			payload.appearance.clothing ? `Attire: ${payload.appearance.clothing}` : '',
			payload.appearance.modifications ? `Marks: ${payload.appearance.modifications}` : ''
		].filter(Boolean);
		if (appearanceParts.length > 0) {
			lines.push(`**Appearance:** ${appearanceParts.join(' ')}`);
			lines.push('');
		}
	}

	if (payload.psychology) {
		const psychHeader = [
			payload.psychology.mbti ? `MBTI: ${payload.psychology.mbti}` : '',
			payload.psychology.enneagram ? `Enneagram: ${payload.psychology.enneagram}` : '',
			payload.psychology.moral_alignment ? `Alignment: ${payload.psychology.moral_alignment}` : ''
		].filter(Boolean);
		if (psychHeader.length > 0) {
			lines.push(`**Psychology:** ${psychHeader.join(' | ')}`);
			lines.push('');
		}

		if (payload.psychology.big5) {
			lines.push('| Trait | Score |');
			lines.push('| --- | ---: |');
			for (const [trait, score] of Object.entries(payload.psychology.big5)) {
				lines.push(`| ${trait} | ${score}% |`);
			}
			lines.push('');
		}
	}

	if (payload.biography) {
		const bio = useWikiLinks ? convertMentionsToWikiLinks(payload.biography) : payload.biography;
		lines.push(`**Biography:** ${bio}`);
		lines.push('');
	}

	return lines;
}

export function buildWorldBibleMarkdown(
	universe: Universe,
	nodes: ReadonlyArray<AppNode>,
	edges: ReadonlyArray<AppEdge>
): string {
	const lines: string[] = [`# ${universe.name}`, '', '## Overview', '', universe.premise, ''];

	if (universe.constraints.length > 0) {
		lines.push('## World Constraints', '');
		universe.constraints.forEach((constraint, index) => {
			lines.push(`${index + 1}. ${constraint}`);
		});
		lines.push('');
	}

	const nodeById = new Map(nodes.map((node) => [node.id, node]));

	for (const category of CATEGORY_ORDER) {
		const group = nodes
			.filter((node) => node.category === category)
			.sort((a, b) => a.name.localeCompare(b.name));
		if (group.length === 0) continue;

		lines.push(`## ${FOLDER_BY_CATEGORY[category]}`, '');
		for (const node of group) {
			lines.push(`### ${node.name}`, '');
			lines.push(convertMentionsToWikiLinks(node.description), '');
			if (node.category === 'Character') {
				lines.push(...renderCharacterDetails(node, true));
			}
			const attrs = getAttributes(node);
			if (attrs.length > 0) {
				lines.push(`**Attributes:** ${attrs.map((tag) => `#${tag}`).join(' ')}`, '');
			}
		}
	}

	if (edges.length > 0) {
		lines.push('## Relationship Index', '');
		lines.push('| Source | Target | Nature | Context |');
		lines.push('| --- | --- | --- | --- |');
		for (const edge of edges) {
			const sourceName = nodeById.get(edge.source)?.name ?? edge.source;
			const targetName = nodeById.get(edge.target)?.name ?? edge.target;
			lines.push(
				`| ${sourceName} | ${targetName} | ${edge.visual_nature ?? 'Neutral'} | ${edge.relational_context ?? 'Related'} |`
			);
		}
		lines.push('');
	}

	return lines.join('\n');
}

export function buildObsidianVaultFiles(
	universe: Universe,
	nodes: ReadonlyArray<AppNode>,
	edges: ReadonlyArray<AppEdge>
): Record<string, string> {
	const files: Record<string, string> = {};
	const nodeById = new Map(nodes.map((node) => [node.id, node]));

	const overviewLines = [
		'---',
		`id: ${escapeYaml(universe.id)}`,
		`title: ${escapeYaml(universe.name)}`,
		'type: universe',
		'---',
		'',
		`# ${universe.name}`,
		'',
		universe.premise,
		'',
		'## Constraints',
		'',
		...universe.constraints.map((c) => `- ${c}`),
		'',
		'## Entities',
		'',
		...nodes.map((node) => `- [[${sanitizeFilename(node.name)}]] (${node.category})`)
	];
	files['00-Overview.md'] = overviewLines.join('\n');

	const usedPaths = new Set<string>(['00-Overview.md']);
	for (const node of nodes) {
		const folder = FOLDER_BY_CATEGORY[node.category] ?? 'Unknown';
		const baseName = sanitizeFilename(node.name);
		let path = `${folder}/${baseName}.md`;
		let suffix = 2;
		while (usedPaths.has(path)) {
			path = `${folder}/${baseName}-${suffix}.md`;
			suffix++;
		}
		usedPaths.add(path);

		const attrs = getAttributes(node);
		const incident = edges.filter((edge) => edge.source === node.id || edge.target === node.id);

		const noteLines = [
			'---',
			`id: ${escapeYaml(node.id)}`,
			`name: ${escapeYaml(node.name)}`,
			`category: ${escapeYaml(node.category)}`,
			`tags: [${attrs.map((tag) => escapeYaml(tag)).join(', ')}]`,
			'---',
			'',
			`# ${node.name}`,
			'',
			convertMentionsToWikiLinks(node.description),
			''
		];

		if (node.category === 'Character') {
			noteLines.push(...renderCharacterDetails(node, true));
		}

		if (incident.length > 0) {
			noteLines.push('## Connections', '');
			for (const edge of incident) {
				const isOutgoing = edge.source === node.id;
				const other = nodeById.get(isOutgoing ? edge.target : edge.source);
				const otherLabel = other
					? `[[${sanitizeFilename(other.name)}]]`
					: isOutgoing
						? edge.target
						: edge.source;
				noteLines.push(
					`- ${isOutgoing ? '->' : '<-'} ${otherLabel} (${edge.visual_nature ?? 'Neutral'}): ${edge.relational_context ?? 'Related'}`
				);
			}
			noteLines.push('');
		}

		files[path] = noteLines.join('\n');
	}

	return files;
}

const CRC32_TABLE = (() => {
	const table = new Uint32Array(256);
	for (let i = 0; i < 256; i++) {
		let c = i;
		for (let j = 0; j < 8; j++) {
			c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
		}
		table[i] = c >>> 0;
	}
	return table;
})();

function crc32(bytes: Uint8Array): number {
	let crc = 0xffffffff;
	for (let i = 0; i < bytes.length; i++) {
		crc = CRC32_TABLE[(crc ^ bytes[i]!) & 0xff]! ^ (crc >>> 8);
	}
	return (crc ^ 0xffffffff) >>> 0;
}

export function createZipArchive(files: Record<string, string>): Uint8Array {
	const encoder = new TextEncoder();
	const localChunks: Uint8Array[] = [];
	const centralChunks: Uint8Array[] = [];
	let offset = 0;

	const entries = Object.entries(files);
	for (const [rawPath, content] of entries) {
		const safePath = rawPath.replace(/^\/+/, '').replace(/\.\.\//g, '');
		const nameBytes = encoder.encode(safePath);
		const dataBytes = encoder.encode(content);
		const crc = crc32(dataBytes);

		const localHeader = new Uint8Array(30 + nameBytes.length);
		const localView = new DataView(localHeader.buffer);
		localView.setUint32(0, 0x04034b50, true);
		localView.setUint16(4, 20, true);
		localView.setUint16(6, 0x0800, true);
		localView.setUint16(8, 0, true);
		localView.setUint16(10, 0, true);
		localView.setUint16(12, 0, true);
		localView.setUint32(14, crc, true);
		localView.setUint32(18, dataBytes.length, true);
		localView.setUint32(22, dataBytes.length, true);
		localView.setUint16(26, nameBytes.length, true);
		localView.setUint16(28, 0, true);
		localHeader.set(nameBytes, 30);

		localChunks.push(localHeader, dataBytes);

		const centralHeader = new Uint8Array(46 + nameBytes.length);
		const centralView = new DataView(centralHeader.buffer);
		centralView.setUint32(0, 0x02014b50, true);
		centralView.setUint16(4, 20, true);
		centralView.setUint16(6, 20, true);
		centralView.setUint16(8, 0x0800, true);
		centralView.setUint16(10, 0, true);
		centralView.setUint16(12, 0, true);
		centralView.setUint16(14, 0, true);
		centralView.setUint32(16, crc, true);
		centralView.setUint32(20, dataBytes.length, true);
		centralView.setUint32(24, dataBytes.length, true);
		centralView.setUint16(28, nameBytes.length, true);
		centralView.setUint16(30, 0, true);
		centralView.setUint16(32, 0, true);
		centralView.setUint16(34, 0, true);
		centralView.setUint16(36, 0, true);
		centralView.setUint32(38, 0, true);
		centralView.setUint32(42, offset, true);
		centralHeader.set(nameBytes, 46);

		centralChunks.push(centralHeader);
		offset += localHeader.length + dataBytes.length;
	}

	const centralSize = centralChunks.reduce((sum, chunk) => sum + chunk.length, 0);
	const eocd = new Uint8Array(22);
	const eocdView = new DataView(eocd.buffer);
	eocdView.setUint32(0, 0x06054b50, true);
	eocdView.setUint16(4, 0, true);
	eocdView.setUint16(6, 0, true);
	eocdView.setUint16(8, entries.length, true);
	eocdView.setUint16(10, entries.length, true);
	eocdView.setUint32(12, centralSize, true);
	eocdView.setUint32(16, offset, true);
	eocdView.setUint16(20, 0, true);

	const totalLength = offset + centralSize + eocd.length;
	const output = new Uint8Array(totalLength);
	let cursor = 0;
	for (const chunk of localChunks) {
		output.set(chunk, cursor);
		cursor += chunk.length;
	}
	for (const chunk of centralChunks) {
		output.set(chunk, cursor);
		cursor += chunk.length;
	}
	output.set(eocd, cursor);

	return output;
}
