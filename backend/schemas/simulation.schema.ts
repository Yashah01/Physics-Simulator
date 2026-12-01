import { z } from 'zod';

export const saveSimulationSchema = z.object({
  experimentId: z.string().min(1).max(64),
  title: z.string().min(1).max(140),
  variables: z.record(z.union([z.number(), z.boolean()])),
  results: z.record(z.number()),
  notes: z.string().max(1000).optional(),
  snapshotUrl: z.string().max(500).optional(),
});

export const historyQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  category: z.string().max(80).optional(),
});

export const createClassroomSchema = z.object({
  name: z.string().min(2).max(120),
  assignedExperimentIds: z.array(z.string().max(64)).max(20).optional().default([]),
});

export const joinClassroomSchema = z.object({
  joinCode: z.string().min(4).max(20),
});

export const presignUploadSchema = z.object({
  filename: z.string().min(1).max(140),
  contentType: z.enum(['image/png', 'image/jpeg', 'application/json', 'model/gltf-binary']),
  sizeBytes: z.number().int().min(1).max(5_000_000),
});
