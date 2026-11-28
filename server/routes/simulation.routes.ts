import { Router } from 'express';
import {
  deleteSimulationController,
  getSimulationController,
  getUserHistoryController,
  saveSimulationController,
} from '../controllers/simulation.controller.js';
import { requireAuth, requireOwnership } from '../middlewares/auth.js';
import { validateBody, validateQuery } from '../middlewares/validate.js';
import { historyQuerySchema, saveSimulationSchema } from '../schemas/simulation.schema.js';

export const simulationRouter = Router();

simulationRouter.post(
  '/',
  requireAuth,
  validateBody(saveSimulationSchema),
  saveSimulationController,
);
simulationRouter.get('/:id', requireAuth, getSimulationController);
simulationRouter.delete('/:id', requireAuth, deleteSimulationController);

export const userRouter = Router();

userRouter.get(
  '/:id/history',
  requireAuth,
  requireOwnership('id'),
  validateQuery(historyQuerySchema),
  getUserHistoryController,
);
