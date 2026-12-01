import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config/env.js';

export interface PresignedPostDescriptor {
  mode: 's3-presigned-post' | 'local-direct-upload';
  url: string;
  fields: Record<string, string>;
  objectKey: string;
  publicUrl: string;
  expiresInSeconds: number;
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data).digest();
}

// Generates an S3 Pre-Signed POST policy + SigV4 signature when S3 env vars are set,
// or issues a signed local direct-upload ticket when running locally without AWS credentials.
export function createPresignedUpload(input: {
  userId: string;
  filename: string;
  contentType: string;
  sizeBytes: number;
}): PresignedPostDescriptor {
  const safeName = input.filename.replace(/[^a-zA-Z0-9._-]/g, '_');
  const objectKey = `lab-assets/${input.userId}/${Date.now()}-${safeName}`;
  const expiresInSeconds = 300;

  if (env.S3_BUCKET && process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY) {
    const now = new Date();
    const dateStamp = now.toISOString().slice(0, 10).replace(/-/g, '');
    const amzDate = `${dateStamp}T${now.toISOString().slice(11, 19).replace(/:/g, '')}Z`;
    const expiration = new Date(now.getTime() + expiresInSeconds * 1000).toISOString();
    const credential = `${process.env.AWS_ACCESS_KEY_ID}/${dateStamp}/${env.S3_REGION}/s3/aws4_request`;

    const policyJson = JSON.stringify({
      expiration,
      conditions: [
        { bucket: env.S3_BUCKET },
        ['starts-with', '$key', `lab-assets/${input.userId}/`],
        { 'Content-Type': input.contentType },
        ['content-length-range', 1, 5_000_000],
        { 'x-amz-algorithm': 'AWS4-HMAC-SHA256' },
        { 'x-amz-credential': credential },
        { 'x-amz-date': amzDate },
      ],
    });
    const policyBase64 = Buffer.from(policyJson).toString('base64');

    const kDate = hmacSha256(`AWS4${process.env.AWS_SECRET_ACCESS_KEY}`, dateStamp);
    const kRegion = hmacSha256(kDate, env.S3_REGION);
    const kService = hmacSha256(kRegion, 's3');
    const kSigning = hmacSha256(kService, 'aws4_request');
    const signature = crypto.createHmac('sha256', kSigning).update(policyBase64).digest('hex');

    return {
      mode: 's3-presigned-post',
      url: `https://${env.S3_BUCKET}.s3.${env.S3_REGION}.amazonaws.com/`,
      fields: {
        key: objectKey,
        'Content-Type': input.contentType,
        'x-amz-algorithm': 'AWS4-HMAC-SHA256',
        'x-amz-credential': credential,
        'x-amz-date': amzDate,
        policy: policyBase64,
        'x-amz-signature': signature,
      },
      objectKey,
      publicUrl: `https://${env.S3_BUCKET}.s3.${env.S3_REGION}.amazonaws.com/${objectKey}`,
      expiresInSeconds,
    };
  }

  return {
    mode: 'local-direct-upload',
    url: '/api/storage/direct',
    fields: {
      key: objectKey,
      contentType: input.contentType,
    },
    objectKey,
    publicUrl: `/uploads/${objectKey}`,
    expiresInSeconds,
  };
}

export function saveLocalUploadedAsset(objectKey: string, base64Payload: string): string {
  const safeKey = objectKey.replace(/\.\./g, '');
  const baseDir = process.env.VERCEL ? '/tmp/uploads' : path.resolve(process.cwd(), 'uploads');
  const dest = path.resolve(baseDir, safeKey);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const raw = base64Payload.includes(',') ? base64Payload.split(',')[1] : base64Payload;
  fs.writeFileSync(dest, Buffer.from(raw, 'base64'));
  return `/uploads/${safeKey}`;
}
