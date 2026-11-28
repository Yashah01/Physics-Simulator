import { Router } from 'express';
import {
  auditLogsController,
  classroomRosterController,
  createClassroomController,
  directUploadController,
  joinClassroomController,
  listClassroomsController,
  presignUploadController,
} from '../controllers/classroom.controller.js';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import { validateBody } from '../middlewares/validate.js';
import {
  createClassroomSchema,
  joinClassroomSchema,
  presignUploadSchema,
} from '../schemas/simulation.schema.js';

export const classroomRouter = Router();

classroomRouter.get('/', requireAuth, listClassroomsController);
classroomRouter.post(
  '/',
  requireAuth,
  requireRole(['TEACHER', 'ADMIN']),
  validateBody(createClassroomSchema),
  createClassroomController,
);
classroomRouter.post(
  '/join',
  requireAuth,
  validateBody(joinClassroomSchema),
  joinClassroomController,
);
classroomRouter.get(
  '/:id/roster',
  requireAuth,
  requireRole(['TEACHER', 'ADMIN']),
  classroomRosterController,
);

export const storageRouter = Router();

storageRouter.post(
  '/presign',
  requireAuth,
  validateBody(presignUploadSchema),
  presignUploadController,
);
storageRouter.post('/direct', requireAuth, directUploadController);

export const adminRouter = Router();
adminRouter.get('/audit-logs', requireAuth, requireRole(['ADMIN']), auditLogsController);
