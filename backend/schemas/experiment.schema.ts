import { z } from 'zod';

export const experimentQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24),
  category: z.string().max(80).optional(),
  search: z.string().max(120).optional(),
});

export const experimentUpdateSchema = z.object({
  title: z.string().min(2).max(160).optional(),
  objective: z.string().min(10).max(500).optional(),
  defaultVariables: z.record(z.union([z.number(), z.boolean()])).optional(),
});

export const architectPromptSchema = z.object({
  query: z.string().min(2).max(300),
});
