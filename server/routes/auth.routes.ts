import { Router } from 'express';
import {
  guestController,
  loginController,
  loginPasskeyController,
  logoutController,
  meController,
  mergeGuestController,
  oauthCallbackController,
  refreshController,
  registerController,
  registerPasskeyController,
} from '../controllers/auth.controller.js';
import { requireAuth } from '../middlewares/auth.js';
import { validateBody } from '../middlewares/validate.js';
import {
  loginSchema,
  mergeGuestSchema,
  oauthLoginSchema,
  passkeyLoginSchema,
  passkeyRegisterSchema,
  registerSchema,
} from '../schemas/auth.schema.js';

export const authRouter = Router();

authRouter.post('/guest', guestController);
authRouter.post('/register', validateBody(registerSchema), registerController);
authRouter.post('/login', validateBody(loginSchema), loginController);
authRouter.post('/oauth/callback', validateBody(oauthLoginSchema), oauthCallbackController);
authRouter.post('/refresh', refreshController);
authRouter.post('/logout', logoutController);
authRouter.get('/me', requireAuth, meController);
authRouter.post('/merge-guest', requireAuth, validateBody(mergeGuestSchema), mergeGuestController);
authRouter.post(
  '/passkey/register',
  requireAuth,
  validateBody(passkeyRegisterSchema),
  registerPasskeyController,
);
authRouter.post('/passkey/login', validateBody(passkeyLoginSchema), loginPasskeyController);
