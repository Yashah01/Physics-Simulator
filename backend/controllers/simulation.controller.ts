import type { Request, Response } from 'express';
import {
  deleteSimulationState,
  getPaginatedUserHistory,
  getSimulationStateById,
  saveSimulationState,
} from '../services/simulation.service.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const saveSimulationController = asyncHandler((req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }
  const body = req.body as {
    experimentId: string;
    title: string;
    variables: Record<string, number | boolean>;
    results: Record<string, number>;
    notes?: string;
    snapshotUrl?: string;
  };
  const saved = saveSimulationState({
    userId: req.user.id,
    ...body,
  });
  res.status(201).json(saved);
});

export const getSimulationController = asyncHandler((req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }
  const record = getSimulationStateById(String(req.params.id));
  if (req.user.role !== 'ADMIN' && record.userId !== req.user.id) {
    throw new AppError('Access denied to another user simulation state', 403, 'FORBIDDEN_IDOR');
  }
  res.json(record);
});

export const getUserHistoryController = asyncHandler((req: Request, res: Response) => {
  const { page, limit, category } = req.query as unknown as {
    page: number;
    limit: number;
    category?: string;
  };
  const history = getPaginatedUserHistory(String(req.params.id), page, limit, category);
  res.json(history);
});

export const deleteSimulationController = asyncHandler((req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }
  deleteSimulationState(String(req.params.id), req.user.id, req.user.role === 'ADMIN');
  res.status(204).send();
});
