import type { Request, Response } from 'express';
import {
  createClassroom,
  getClassroomRosterProgress,
  joinClassroomByCode,
  listUserClassrooms,
} from '../services/classroom.service.js';
import { createPresignedUpload, saveLocalUploadedAsset } from '../services/storage.service.js';
import { listRecentAuditLogs } from '../services/audit.service.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createClassroomController = asyncHandler((req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  const { name, assignedExperimentIds } = req.body as {
    name: string;
    assignedExperimentIds: string[];
  };
  const classroom = createClassroom(req.user.id, name, assignedExperimentIds);
  res.status(201).json(classroom);
});

export const joinClassroomController = asyncHandler((req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  const { joinCode } = req.body as { joinCode: string };
  const classroom = joinClassroomByCode(req.user.id, joinCode);
  res.json(classroom);
});

export const listClassroomsController = asyncHandler((req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  const classrooms = listUserClassrooms(req.user.id, req.user.role);
  res.json({ items: classrooms });
});

export const classroomRosterController = asyncHandler((req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  const roster = getClassroomRosterProgress(String(req.params.id), req.user.id, req.user.role);
  res.json({ items: roster });
});

export const presignUploadController = asyncHandler((req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  const body = req.body as { filename: string; contentType: string; sizeBytes: number };
  const ticket = createPresignedUpload({ userId: req.user.id, ...body });
  res.json(ticket);
});

export const directUploadController = asyncHandler((req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  const { key, dataBase64 } = req.body as { key?: string; dataBase64?: string };
  if (!key || !dataBase64) {
    throw new AppError('Upload key and base64 payload are required', 400, 'INVALID_UPLOAD');
  }
  const publicUrl = saveLocalUploadedAsset(key, dataBase64);
  res.status(201).json({ publicUrl });
});

export const auditLogsController = asyncHandler((_req: Request, res: Response) => {
  const logs = listRecentAuditLogs(50);
  res.json({ items: logs });
});
