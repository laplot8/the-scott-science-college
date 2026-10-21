import { beforeAll, afterAll, afterEach, it, expect, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import nodemailer from 'nodemailer';
import mongoose from 'mongoose';
import { connection, database, readiness } from '@/server/db';
import { requestReset } from '@/server/identity/auth';
import { dispatchResetMail } from '@/server/identity/mail';
import { errorResponse, jsonInput } from '@/server/http';
import { privateLearningStore } from '@/server/learning/files';
import { signedIdentity, guardTestDatabase, beginIdentityFixtureBatch } from '../fixtures';
import { encrypt } from '@/server/identity/crypto';
beforeAll(async () => {
  await guardTestDatabase();
  await beginIdentityFixtureBatch();
});
afterEach(() => vi.restoreAllMocks());
afterAll(async () => {
  await (await connection()).close();
});
it('retries a local message-provider outage without duplicate/reset-token loss, then reaches only Mailpit', async () => {
  const who = await signedIdentity('Student'),
    id = await requestReset(who.email, randomUUID()),
    db = await database(),
    send = vi.spyOn(nodemailer, 'createTransport').mockImplementationOnce(() => {
      throw Error('Synthetic provider outage');
    });
  expect(await dispatchResetMail(id)).toBe(false);
  send.mockRestore();
  let job = await db.collection('outboxEvents').findOne({ id });
  expect(job).toMatchObject({
    state: 'Pending',
    attempt: 1,
    lastErrorCode: 'LOCAL_MAIL_UNAVAILABLE',
  });
  expect(typeof job!.payloadEncrypted).toBe('string');
  await db.collection('outboxEvents').updateOne({ id }, { $set: { nextAttemptAt: new Date(0) } });
  expect(await dispatchResetMail(id)).toBe(true);
  job = await db.collection('outboxEvents').findOne({ id });
  expect(job).toMatchObject({ state: 'DeliveredToLocalSink', attempt: 2 });
  expect(job).not.toHaveProperty('payloadEncrypted');
  expect(await dispatchResetMail(id)).toBe(false);
});
it('blocks an injected external destination before constructing any network transport', async () => {
  const db = await database(),
    id = randomUUID(),
    transport = vi.spyOn(nodemailer, 'createTransport');
  await db
    .collection('outboxEvents')
    .insertOne({
      id,
      kind: 'password-reset',
      state: 'Pending',
      attempt: 0,
      nextAttemptAt: new Date(0),
      payloadEncrypted: encrypt(
        JSON.stringify({ email: 'synthetic@example.com', token: 'a'.repeat(96) }),
      ),
    });
  expect(await dispatchResetMail(id)).toBe(false);
  expect(transport).not.toHaveBeenCalled();
  expect(await db.collection('outboxEvents').findOne({ id })).toMatchObject({
    state: 'Pending',
    attempt: 1,
  });
});
it('refuses traversal and proves unavailable/corrupt file reads do not become public content', async () => {
  for (const key of ['../.env.local', 'file:///etc/passwd', 'a'.repeat(64) + '/x'])
    await expect(privateLearningStore.read(key)).rejects.toMatchObject({ status: 503 });
  await expect(privateLearningStore.read('a'.repeat(64))).rejects.toThrow();
});
it('fails closed for an actual unreachable independent DB socket and keeps error responses secret-free and uncached', async () => {
  const bad = mongoose.createConnection('mongodb://127.0.0.1:1/scott_erp_test_identity', {
    serverSelectionTimeoutMS: 250,
  });
  try {
    await expect(bad.asPromise()).rejects.toThrow();
  } finally {
    await bad.close().catch(() => {});
  }
  const response = errorResponse(
    new Error(['mongodb://', 'synthetic:', 'do-not-echo', '@127.0.0.1:1/hidden'].join('')),
    randomUUID(),
  );
  expect(response.status).toBe(503);
  expect(response.headers.get('cache-control')).toContain('no-store');
  expect(await response.text()).not.toMatch(/do-not-echo|mongodb:|hidden/);
  await readiness(); // The real shared ERP replica set was never stopped or repointed.
});
it('enforces independent streaming byte limits even without Content-Length', async () => {
  const request = (size: number) =>
    new Request('https://127.0.0.2:3443/api/test', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ x: 'x'.repeat(size) }),
    });
  await expect(jsonInput(request(17000))).rejects.toMatchObject({ status: 413 });
  await expect(jsonInput(request(33000), 32768)).rejects.toMatchObject({ status: 413 });
  await expect(jsonInput(request(328000), 327680)).rejects.toMatchObject({ status: 413 });
  expect(await jsonInput(request(17000), 32768)).toHaveProperty('x');
});
