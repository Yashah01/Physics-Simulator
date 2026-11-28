import net from 'node:net';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

interface CacheEntry {
  value: string;
  expiresAt: number;
}

// Lightweight Redis RESP client with automatic in-memory fallback so missing Redis never crashes the server.
class CacheService {
  private memoryCache = new Map<string, CacheEntry>();
  private redisAvailable = false;

  constructor() {
    void this.probeRedis();
  }

  private async probeRedis(): Promise<void> {
    if (!env.REDIS_URL || env.NODE_ENV === 'test') return;
    try {
      const url = new URL(env.REDIS_URL);
      const port = Number(url.port || 6379);
      const host = url.hostname || '127.0.0.1';
      await new Promise<void>((resolve, reject) => {
        const sock = net.createConnection({ host, port, timeout: 400 }, () => {
          this.redisAvailable = true;
          sock.end();
          resolve();
        });
        sock.on('error', reject);
        sock.on('timeout', () => {
          sock.destroy();
          reject(new Error('Redis probe timeout'));
        });
      });
      logger.info({ host, port }, 'Redis cache detected');
    } catch {
      this.redisAvailable = false;
      logger.debug('Redis unavailable locally; using graceful in-memory fallback cache');
    }
  }

  private sendRedisCommand(args: string[]): Promise<string | null> {
    if (!this.redisAvailable || !env.REDIS_URL) return Promise.resolve(null);
    return new Promise((resolve) => {
      try {
        const url = new URL(env.REDIS_URL);
        const sock = net.createConnection(
          { host: url.hostname || '127.0.0.1', port: Number(url.port || 6379), timeout: 500 },
          () => {
            const cmd = `*${args.length}\r\n${args
              .map((a) => `$${Buffer.byteLength(a)}\r\n${a}\r\n`)
              .join('')}`;
            sock.write(cmd);
          },
        );
        let buf = '';
        sock.on('data', (chunk) => {
          buf += chunk.toString('utf8');
          sock.end();
        });
        sock.on('end', () => resolve(buf || null));
        sock.on('error', () => {
          this.redisAvailable = false;
          resolve(null);
        });
      } catch {
        resolve(null);
      }
    });
  }

  async get<T>(key: string): Promise<T | null> {
    if (this.redisAvailable) {
      const raw = await this.sendRedisCommand(['GET', key]);
      if (raw && raw.startsWith('$') && !raw.startsWith('$-1')) {
        const idx = raw.indexOf('\r\n');
        const payload = raw.slice(idx + 2).replace(/\r\n$/, '');
        try {
          return JSON.parse(payload) as T;
        } catch {
          // Fall through to memory cache
        }
      }
    }
    const local = this.memoryCache.get(key);
    if (!local) return null;
    if (local.expiresAt <= Date.now()) {
      this.memoryCache.delete(key);
      return null;
    }
    return JSON.parse(local.value) as T;
  }

  async set(key: string, value: unknown, ttlSeconds = 120): Promise<void> {
    const serialized = JSON.stringify(value);
    this.memoryCache.set(key, {
      value: serialized,
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
    if (this.redisAvailable) {
      await this.sendRedisCommand(['SETEX', key, String(ttlSeconds), serialized]);
    }
  }

  async invalidatePrefix(prefix: string): Promise<void> {
    for (const key of this.memoryCache.keys()) {
      if (key.startsWith(prefix)) {
        this.memoryCache.delete(key);
      }
    }
    if (this.redisAvailable) {
      // Also wipe exact known keys when updated
      await this.sendRedisCommand(['DEL', `${prefix}`]);
    }
  }
}

export const cacheService = new CacheService();
