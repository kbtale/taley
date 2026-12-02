import { computeInitialLayout } from '$lib/layout/graph-layout.js';
import type { AppEdge, AppEvent, AppNode, Universe } from '$lib/state/types.js';

export const SAMPLE_UNIVERSE_ID = 'universe:salt-and-glass-archipelago';

export interface UniverseSnapshot {
	universe: Universe;
	nodes: AppNode[];
	edges: AppEdge[];
	events: AppEvent[];
}

const RAW_NODES: Omit<AppNode, 'position'>[] = [
	{
		id: 'node:character-maren-solis',
		name: 'Maren Solis',
		category: 'Character',
		description:
			'Chief hydrographer of c!Tidewright Guild!c who charts l!Glass Spire!l using a!Brine Astrolabe!a.',
		payload: {
			identity: {
				name: 'Maren Solis',
				age: 34,
				species: 'Human',
				gender: 'Female'
			},
			appearance: {
				description: 'Salt-weathered hands, silver-streaked dark hair, steady slate eyes.',
				clothing: 'Waxed linen survey coat with brass caliper pockets.',
				modifications: 'Ink-etched tide tables along her left forearm.'
			},
			psychology: {
				mbti: 'INTJ',
				enneagram: '5w6',
				big5: {
					openness: 84,
					conscientiousness: 82,
					extraversion: 34,
					agreeableness: 48,
					neuroticism: 41
				},
				moral_alignment: 'Lawful Neutral'
			},
			biography:
				'Trained beneath l!Glass Spire!l after surviving e!The Great Ebb!e, Maren suspects p!Vitreous Tide!p is accelerating faster than c!Salt Senate!c admits.',
			dynamic_attributes: ['hydrographer', 'cartographer', 'skeptic', 'tide-reader']
		}
	},
	{
		id: 'node:character-tomas-verne',
		name: 'Tomas Verne',
		category: 'Character',
		description:
			'Envoy of c!Salt Senate!c stationed at l!Port Halcyon!l who negotiates salt tariffs with c!Tidewright Guild!c.',
		payload: {
			identity: {
				name: 'Tomas Verne',
				age: 47,
				species: 'Human',
				gender: 'Male'
			},
			appearance: {
				description: 'Broad-shouldered diplomat with an immaculate trimmed beard and coral signet.',
				clothing: 'Ochre wool mantle pinned with a kiln-glass crest.',
				modifications: 'None.'
			},
			psychology: {
				mbti: 'ENTJ',
				enneagram: '3w2',
				big5: {
					openness: 61,
					conscientiousness: 88,
					extraversion: 79,
					agreeableness: 52,
					neuroticism: 36
				},
				moral_alignment: 'Lawful Neutral'
			},
			biography:
				'Tomas drafted the charter upholding o!Law of Buoyancy!o after e!The Great Ebb!e, balancing mercantile order against the warnings of c!Maren Solis!c.',
			dynamic_attributes: ['diplomat', 'senator', 'tariff-keeper', 'pragmatist']
		}
	},
	{
		id: 'node:character-sable-kestrel',
		name: 'Sable Kestrel',
		category: 'Character',
		description:
			'Free diver from l!Sunken Cisterns!l who salvages relics from p!Vitreous Tide!p alongside a!Amber Lantern!a.',
		payload: {
			identity: {
				name: 'Sable Kestrel',
				age: 26,
				species: 'Human',
				gender: 'Non-binary'
			},
			appearance: {
				description: 'Lithe build, sun-bleached braids, pale brine scars across the collarbone.',
				clothing: 'Oiled sharkskin vest and braided kelp harness.',
				modifications: 'Copper ear plugs tuned to deep-water pressure shifts.'
			},
			psychology: {
				mbti: 'ISTP',
				enneagram: '7w8',
				big5: {
					openness: 78,
					conscientiousness: 44,
					extraversion: 63,
					agreeableness: 57,
					neuroticism: 39
				},
				moral_alignment: 'Chaotic Good'
			},
			biography:
				'Born aboard a drift-barge near l!Port Halcyon!l, Sable opposes c!Salt Senate!c monopolies and trades contraband charts with c!Maren Solis!c.',
			dynamic_attributes: ['salvager', 'free-diver', 'smuggler', 'scout']
		}
	},
	{
		id: 'node:character-iora-benn',
		name: 'Iora Benn',
		category: 'Character',
		description:
			'Master glassblower of l!Kiln Terrace!l who forged a!Amber Lantern!a for c!Tidewright Guild!c.',
		payload: {
			identity: {
				name: 'Iora Benn',
				age: 58,
				species: 'Human',
				gender: 'Female'
			},
			appearance: {
				description: 'Calloused palms, smoky amber spectacles, resonant low voice.',
				clothing: 'Asbestos-lined leather apron over unbleached cotton.',
				modifications: 'Heat-silvered knuckles from forty years at the furnace.'
			},
			psychology: {
				mbti: 'INFJ',
				enneagram: '1w9',
				big5: {
					openness: 81,
					conscientiousness: 76,
					extraversion: 42,
					agreeableness: 73,
					neuroticism: 45
				},
				moral_alignment: 'Neutral Good'
			},
			biography:
				'Iora remembers the pre-ebb furnaces of l!Kiln Terrace!l and guards the recipe for o!Glasscraft Temper!o.',
			dynamic_attributes: ['artisan', 'glassblower', 'elder', 'mentor']
		}
	},
	{
		id: 'node:location-glass-spire',
		name: 'Glass Spire',
		category: 'Location',
		description:
			'Tidal observatory rising above l!Port Halcyon!l where c!Tidewright Guild!c measures p!Vitreous Tide!p.',
		payload: {
			description:
				'Built from fused sea-silica pillars, the spire houses brass pendulums and mirror chambers aligned to seasonal currents.',
			dynamic_attributes: ['observatory', 'lighthouse', 'tidal-archive']
		}
	},
	{
		id: 'node:location-port-halcyon',
		name: 'Port Halcyon',
		category: 'Location',
		description:
			'Terraced limestone harbor governed by c!Salt Senate!c and ringed by salt-evaporation pans.',
		payload: {
			description:
				'Every trade barge must weigh anchor here under o!Law of Buoyancy!o before crossing the outer shoals.',
			dynamic_attributes: ['harbor', 'capital', 'trade-hub']
		}
	},
	{
		id: 'node:location-sunken-cisterns',
		name: 'Sunken Cisterns',
		category: 'Location',
		description:
			'Flooded pre-ebb vaults beneath l!Port Halcyon!l exposed only when p!Vitreous Tide!p retreats.',
		payload: {
			description:
				'Crystalline salt arches preserve ancient instruments sought by divers like c!Sable Kestrel!c.',
			dynamic_attributes: ['ruins', 'submerged', 'vaults']
		}
	},
	{
		id: 'node:location-kiln-terrace',
		name: 'Kiln Terrace',
		category: 'Location',
		description:
			'Windward cliffside quarter where artisans like c!Iora Benn!c fuse brine-sand into structural glass.',
		payload: {
			description:
				'Twin basalt chimneys vent sweet kelp smoke across the harbor whenever a new hull lens is poured.',
			dynamic_attributes: ['workshops', 'furnaces', 'cliffside']
		}
	},
	{
		id: 'node:collective-tidewright-guild',
		name: 'Tidewright Guild',
		category: 'Collective',
		description:
			'Chartered order of cartographers and lens-makers headquartered inside l!Glass Spire!l.',
		payload: {
			description:
				'Led in the field by c!Maren Solis!c, the guild maintains every beacon and sounding chain across the archipelago.',
			dynamic_attributes: ['guild', 'navigators', 'scholars']
		}
	},
	{
		id: 'node:collective-salt-senate',
		name: 'Salt Senate',
		category: 'Collective',
		description:
			'Oligarchic council in l!Port Halcyon!l controlling freshwater rations and glass-hull charters.',
		payload: {
			description:
				'Represented by c!Tomas Verne!c, the senate enforces o!Law of Buoyancy!o with strict tariff patrols.',
			dynamic_attributes: ['council', 'oligarchy', 'lawmakers']
		}
	},
	{
		id: 'node:event-the-great-ebb',
		name: 'The Great Ebb',
		category: 'Event',
		description:
			'Three-day ocean withdrawal twelve years ago that cracked l!Sunken Cisterns!l and reshaped harbor trade.',
		payload: {
			description:
				'When the sea returned as p!Vitreous Tide!p, half the old wooden fleet calcified overnight, prompting c!Salt Senate!c to mandate glass-sheathed hulls.',
			dynamic_attributes: ['cataclysm', 'turning-point', 'historical']
		}
	},
	{
		id: 'node:phenomenon-vitreous-tide',
		name: 'Vitreous Tide',
		category: 'Phenomenon',
		description:
			'Mineral-dense surge that coats immersed timber and stone in translucent salt-glass crusts.',
		payload: {
			description:
				'Tracked hourly from l!Glass Spire!l, its intervals have shortened by four minutes every lunar cycle.',
			dynamic_attributes: ['mineral-surge', 'calcification', 'tidal-anomaly']
		}
	},
	{
		id: 'node:concept-law-of-buoyancy',
		name: 'Law of Buoyancy',
		category: 'Concept',
		description:
			'Civic compact stating that every vessel owes equal ballast in fresh water and glass repair.',
		payload: {
			description:
				'Codified by c!Salt Senate!c after e!The Great Ebb!e, the law ties citizenship rights directly to seaworthiness.',
			dynamic_attributes: ['maritime-law', 'civic-compact', 'taxation']
		}
	},
	{
		id: 'node:artifact-brine-astrolabe',
		name: 'Brine Astrolabe',
		category: 'Artifact',
		description:
			'Nested brass and blown-glass instrument carried by c!Maren Solis!c to predict p!Vitreous Tide!p.',
		payload: {
			description:
				'Calibrated with hair-thin salt filaments that chime when mineral density spikes beneath a hull.',
			dynamic_attributes: ['instrument', 'brass', 'navigation']
		}
	},
	{
		id: 'node:artifact-amber-lantern',
		name: 'Amber Lantern',
		category: 'Artifact',
		description:
			'Pressure-sealed kelp-oil lamp forged at l!Kiln Terrace!l that cuts through mineral silt.',
		payload: {
			description:
				'Carried by c!Sable Kestrel!c into l!Sunken Cisterns!l, its warm beam reveals hairline fractures in salt-glass.',
			dynamic_attributes: ['lantern', 'salvage-gear', 'kiln-glass']
		}
	}
];

const SAMPLE_EDGES: AppEdge[] = [
	{
		id: 'edge:maren-tidewright',
		source: 'node:character-maren-solis',
		target: 'node:collective-tidewright-guild',
		visual_nature: 'Belonging',
		relational_context: 'Chief hydrographer'
	},
	{
		id: 'edge:maren-astrolabe',
		source: 'node:character-maren-solis',
		target: 'node:artifact-brine-astrolabe',
		visual_nature: 'Positive',
		relational_context: 'Calibrates and carries'
	},
	{
		id: 'edge:maren-sable',
		source: 'node:character-maren-solis',
		target: 'node:character-sable-kestrel',
		visual_nature: 'Positive',
		relational_context: 'Trades clandestine sounding charts'
	},
	{
		id: 'edge:maren-tomas',
		source: 'node:character-maren-solis',
		target: 'node:character-tomas-verne',
		visual_nature: 'Negative',
		relational_context: 'Clashes over tide-warning disclosure'
	},
	{
		id: 'edge:tomas-senate',
		source: 'node:character-tomas-verne',
		target: 'node:collective-salt-senate',
		visual_nature: 'Hierarchical',
		relational_context: 'Senior trade envoy'
	},
	{
		id: 'edge:tomas-law',
		source: 'node:character-tomas-verne',
		target: 'node:concept-law-of-buoyancy',
		visual_nature: 'Positive',
		relational_context: 'Primary author and enforcer'
	},
	{
		id: 'edge:sable-senate',
		source: 'node:character-sable-kestrel',
		target: 'node:collective-salt-senate',
		visual_nature: 'Negative',
		relational_context: 'Evades harbor salvage tariffs'
	},
	{
		id: 'edge:sable-cisterns',
		source: 'node:character-sable-kestrel',
		target: 'node:location-sunken-cisterns',
		visual_nature: 'Neutral',
		relational_context: 'Explores during low ebb'
	},
	{
		id: 'edge:sable-lantern',
		source: 'node:character-sable-kestrel',
		target: 'node:artifact-amber-lantern',
		visual_nature: 'Positive',
		relational_context: 'Relies on underwater beam'
	},
	{
		id: 'edge:iora-terrace',
		source: 'node:character-iora-benn',
		target: 'node:location-kiln-terrace',
		visual_nature: 'Belonging',
		relational_context: 'Master of the high furnaces'
	},
	{
		id: 'edge:iora-lantern',
		source: 'node:character-iora-benn',
		target: 'node:artifact-amber-lantern',
		visual_nature: 'Positive',
		relational_context: 'Blown and annealed by hand'
	},
	{
		id: 'edge:guild-spire',
		source: 'node:collective-tidewright-guild',
		target: 'node:location-glass-spire',
		visual_nature: 'Belonging',
		relational_context: 'Operates tidal observatory'
	},
	{
		id: 'edge:senate-halcyon',
		source: 'node:collective-salt-senate',
		target: 'node:location-port-halcyon',
		visual_nature: 'Hierarchical',
		relational_context: 'Governs harbor districts'
	},
	{
		id: 'edge:ebb-tide',
		source: 'node:event-the-great-ebb',
		target: 'node:phenomenon-vitreous-tide',
		visual_nature: 'Negative',
		relational_context: 'Triggered recurring mineral surges'
	},
	{
		id: 'edge:spire-tide',
		source: 'node:location-glass-spire',
		target: 'node:phenomenon-vitreous-tide',
		visual_nature: 'Neutral',
		relational_context: 'Measures interval compression'
	},
	{
		id: 'edge:cisterns-halcyon',
		source: 'node:location-sunken-cisterns',
		target: 'node:location-port-halcyon',
		visual_nature: 'Belonging',
		relational_context: 'Lies beneath harbor foundations'
	}
];

export function createSampleUniverseSnapshot(): UniverseSnapshot {
	const layout = computeInitialLayout(RAW_NODES);
	const nodes: AppNode[] = RAW_NODES.map((node) => ({
		...node,
		payload: node.payload ? structuredClone(node.payload) : undefined,
		position: layout.get(node.id) ?? { x: 0, y: 0 }
	}));

	return {
		universe: {
			id: SAMPLE_UNIVERSE_ID,
			name: 'Salt & Glass Archipelago',
			premise:
				'A tidal maritime republic where mineral-rich surges glaze coastal stone into translucent glass, forcing cartographers, glassblowers, and harbor senators to negotiate survival around every ebb.',
			constraints: [
				'Timber hulls calcify within three voyages unless sheathed in kiln-tempered glass.',
				'Fresh water is rationed by harbor ballast ledgers under the Law of Buoyancy.',
				'Vitreous Tide intervals shrink subtly after every deep seismic tremor.'
			],
			createdAt: new Date().toISOString()
		},
		nodes,
		edges: SAMPLE_EDGES.map((edge) => ({ ...edge })),
		events: [
			{
				id: 'event:sample-genesis',
				type: 'discovery',
				name: 'Archive Loaded',
				message:
					'Explored Salt & Glass Archipelago with 15 interconnected entities and 16 typed relationships.',
				timestamp: Date.now()
			}
		]
	};
}
