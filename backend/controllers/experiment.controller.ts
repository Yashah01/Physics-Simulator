import type { Request, Response } from 'express';
import {
  getExperimentBlueprint,
  listExperiments,
  updateExperimentBlueprint,
} from '../services/experiment.service.js';
import { generateSimulationBlueprint } from '../services/architect.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listExperimentsController = asyncHandler((req: Request, res: Response) => {
  const { page, limit, category, search } = req.query as unknown as {
    page: number;
    limit: number;
    category?: string;
    search?: string;
  };
  const data = listExperiments({ page, limit, category, search });
  res.json(data);
});

export const getExperimentController = asyncHandler((req: Request, res: Response) => {
  const idOrSlug = String(req.params.id);
  const blueprint = getExperimentBlueprint(idOrSlug);
  res.json(blueprint);
});

export const updateExperimentController = asyncHandler(async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const body = req.body as {
    title?: string;
    objective?: string;
    defaultVariables?: Record<string, number | boolean>;
  };
  const updated = await updateExperimentBlueprint(id, body);
  res.json(updated);
});

export const architectBlueprintController = asyncHandler(async (req: Request, res: Response) => {
  const { query } = req.body as { query: string };
  const result = await generateSimulationBlueprint(query);
  res.json(result);
});
