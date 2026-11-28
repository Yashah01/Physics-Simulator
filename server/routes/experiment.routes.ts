import { Router } from 'express';
import {
  architectBlueprintController,
  getExperimentController,
  listExperimentsController,
  updateExperimentController,
} from '../controllers/experiment.controller.js';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import { cacheResponse } from '../middlewares/cache.js';
import { validateBody, validateQuery } from '../middlewares/validate.js';
import {
  architectPromptSchema,
  experimentQuerySchema,
  experimentUpdateSchema,
} from '../schemas/experiment.schema.js';

export const experimentRouter = Router();

experimentRouter.get(
  '/',
  validateQuery(experimentQuerySchema),
  cacheResponse('experiments', 120),
  listExperimentsController,
);
experimentRouter.get('/:id', cacheResponse('experiments', 120), getExperimentController);
experimentRouter.put(
  '/:id',
  requireAuth,
  requireRole(['ADMIN']),
  validateBody(experimentUpdateSchema),
  updateExperimentController,
);
experimentRouter.post(
  '/architect',
  validateBody(architectPromptSchema),
  architectBlueprintController,
);
