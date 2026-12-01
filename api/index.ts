import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from '../backend/app.js';

const app = createApp();

export default function handler(req: IncomingMessage, res: ServerResponse): void {
  app(req as unknown as Parameters<typeof app>[0], res as unknown as Parameters<typeof app>[1]);
}
