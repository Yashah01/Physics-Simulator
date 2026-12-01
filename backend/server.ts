import http from 'node:http';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { closeDb } from './db/client.js';
import { attachSocketGateway } from './realtime/socketGateway.js';
import { alertFatalError, logger } from './utils/logger.js';

const app = createApp();
const server = http.createServer(app);
attachSocketGateway(server);

server.listen(env.PORT, () => {
  logger.info(
    { port: env.PORT, env: env.NODE_ENV, dbProvider: env.DATABASE_PROVIDER },
    'QuantumLab API & WebSocket server online',
  );
});

process.on('SIGINT', () => {
  logger.info('Shutting down QuantumLab server');
  server.close(() => {
    closeDb();
    process.exit(0);
  });
});

process.on('unhandledRejection', (reason) => {
  void alertFatalError('Unhandled Promise Rejection on Node process', reason);
});
