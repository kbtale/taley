import { z } from 'zod';
import { nodeCategorySchema, visualNatureSchema } from './api.js';

export const mutationDiffSchema = z.object({
	id: z.string().min(1),
	nodeId: z.string().min(1),
	nodeName: z.string().min(1),
	field: z.string().min(1).max(120),
	oldValue: z.string(),
	newValue: z.string(),
	accepted: z.boolean().default(true)
});

export const mutationNodeCreateSchema = z.object({
	id: z.string().min(1).optional(),
	name: z.string().trim().min(1).max(160),
	category: nodeCategorySchema,
	description: z.string().trim().max(4000),
	dynamic_attributes: z.array(z.string().trim().min(1)).max(20).optional()
});

export const mutationEdgeCreateSchema = z.object({
	source: z.string().min(1),
	target: z.string().min(1),
	visual_nature: visualNatureSchema.default('Neutral'),
	relational_context: z.string().trim().min(1).max(300).default('Mutated connection')
});

export const mutationRequestSchema = z.object({
	instruction: z
		.string()
		.trim()
		.min(3, 'Mutation instruction must be at least 3 characters')
		.max(1500, 'Mutation instruction must be at most 1500 characters'),
	focusNodeIds: z.array(z.string().min(1)).max(20).optional(),
	localContext: z
		.object({
			universe: z.object({
				id: z.string(),
				name: z.string(),
				premise: z.string(),
				constraints: z.array(z.string())
			}),
			nodes: z.array(
				z.object({
					id: z.string(),
					name: z.string(),
					category: nodeCategorySchema,
					description: z.string(),
					position: z.object({ x: z.number(), y: z.number() }),
					payload: z.record(z.string(), z.unknown()).optional()
				})
			),
			edges: z.array(
				z.object({
					id: z.string(),
					source: z.string(),
					target: z.string(),
					visual_nature: visualNatureSchema.optional(),
					relational_context: z.string().optional()
				})
			)
		})
		.optional()
});

export const aiMutationProposalSchema = z.object({
	summary: z.string().trim().min(1).max(500),
	nodeUpdates: z
		.array(
			z.object({
				nodeId: z.string().min(1),
				field: z.string().min(1).max(120),
				newValue: z.string()
			})
		)
		.default([]),
	nodesToCreate: z.array(mutationNodeCreateSchema).default([]),
	edgesToCreate: z.array(mutationEdgeCreateSchema).default([]),
	nodeIdsToDelete: z.array(z.string().min(1)).default([])
});

export const mutationCommitRequestSchema = z.object({
	description: z.string().trim().min(1).max(1500),
	summary: z.string().trim().min(1).max(500).optional(),
	diffs: z.array(mutationDiffSchema),
	nodesToCreate: z.array(mutationNodeCreateSchema).default([]),
	edgesToCreate: z.array(mutationEdgeCreateSchema).default([]),
	nodeIdsToDelete: z.array(z.string().min(1)).default([])
});

export type MutationRequestInput = z.infer<typeof mutationRequestSchema>;
export type AIMutationProposal = z.infer<typeof aiMutationProposalSchema>;
export type MutationCommitInput = z.infer<typeof mutationCommitRequestSchema>;
