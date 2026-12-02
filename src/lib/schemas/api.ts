import { z } from 'zod';
import { characterPayloadSchema, genericPayloadSchema } from './payload.js';

export const nodeCategorySchema = z.enum([
	'Character',
	'Collective',
	'Location',
	'Event',
	'Artifact',
	'Concept',
	'Phenomenon',
	'Unknown'
]);

export const visualNatureSchema = z.enum([
	'Positive',
	'Negative',
	'Hierarchical',
	'Neutral',
	'Belonging'
]);

export const positionSchema = z.object({
	x: z.number().finite(),
	y: z.number().finite()
});

export const updateUniverseSchema = z
	.object({
		name: z.string().trim().min(1).max(160).optional(),
		seed_premise: z.string().trim().min(3).max(1500).optional(),
		premise: z.string().trim().min(3).max(1500).optional(),
		constraints: z.array(z.string().trim().min(1).max(300)).max(50).optional()
	})
	.refine(
		(data) =>
			data.name !== undefined ||
			data.seed_premise !== undefined ||
			data.premise !== undefined ||
			data.constraints !== undefined,
		'At least one universe field must be provided'
	);

export const createNodeSchema = z.object({
	name: z.string().trim().min(1).max(160),
	category: nodeCategorySchema,
	description: z.string().trim().max(4000).default(''),
	position: positionSchema.optional(),
	payload: z
		.union([characterPayloadSchema, genericPayloadSchema, z.record(z.string(), z.unknown())])
		.optional()
});

export const updateNodeSchema = z
	.object({
		name: z.string().trim().min(1).max(160).optional(),
		category: nodeCategorySchema.optional(),
		description: z.string().trim().max(4000).optional(),
		position: positionSchema.optional(),
		payload: z.record(z.string(), z.unknown()).optional(),
		syncMentions: z.boolean().optional()
	})
	.refine(
		(data) =>
			data.name !== undefined ||
			data.category !== undefined ||
			data.description !== undefined ||
			data.position !== undefined ||
			data.payload !== undefined,
		'At least one node field must be provided'
	);

export const createEdgeSchema = z
	.object({
		source: z.string().trim().min(1),
		target: z.string().trim().min(1),
		visual_nature: visualNatureSchema.default('Neutral'),
		relational_context: z.string().trim().min(1).max(300).default('Related')
	})
	.refine((data) => data.source !== data.target, 'Edge source and target must differ');

export const updateEdgeSchema = z
	.object({
		visual_nature: visualNatureSchema.optional(),
		relational_context: z.string().trim().min(1).max(300).optional()
	})
	.refine(
		(data) => data.visual_nature !== undefined || data.relational_context !== undefined,
		'At least one edge field must be provided'
	);

export const searchQuerySchema = z.object({
	q: z.string().trim().max(200).default(''),
	category: z.union([nodeCategorySchema, z.literal('All')]).default('All')
});

export type UpdateUniverseInput = z.infer<typeof updateUniverseSchema>;
export type CreateNodeInput = z.infer<typeof createNodeSchema>;
export type UpdateNodeInput = z.infer<typeof updateNodeSchema>;
export type CreateEdgeInput = z.infer<typeof createEdgeSchema>;
export type UpdateEdgeInput = z.infer<typeof updateEdgeSchema>;
export type SearchQueryInput = z.infer<typeof searchQuerySchema>;
