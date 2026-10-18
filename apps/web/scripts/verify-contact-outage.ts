import './environment';
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { connectDb } from '../src/lib/db/connection';
import { ContactInquiry } from '../src/models';
import { retryContactEmails } from '../src/services/contact-delivery';
const path = resolve('../../docs/evidence/phase-09-10/smtp-outage.json');
const mode = process.argv[2];
const evidence = JSON.parse(await readFile(path, 'utf8')) as {
  uri: string;
  reference?: string;
  persisted?: boolean;
  pending?: boolean;
  retrySent?: boolean;
  emailCount?: number;
  capturedAt?: string;
};
assert(/^mongodb:\/\/127\.0\.0\.1:27018\/scott_contact_outage_[a-z0-9_]+$/.test(evidence.uri));
process.env.MONGODB_URI = evidence.uri;
const db = await connectDb();
try {
  if (mode === 'submit') {
    await ContactInquiry.createIndexes();
    const response = await fetch('http://localhost:3400/api/contact', {
      method: 'POST',
      headers: {
        Origin: 'http://localhost:3400',
        'Content-Type': 'application/json',
        'Idempotency-Key': randomUUID(),
      },
      body: JSON.stringify({
        name: 'Synthetic SMTP outage fixture',
        email: 'outage-phase09@example.test',
        category: 'general',
        message: 'Synthetic persist-first outage verification only.',
        consent: true,
      }),
      signal: AbortSignal.timeout(20000),
    });
    assert.equal(response.status, 201);
    const body = await response.json();
    assert.equal(body.success, true);
    assert.equal(body.data.notificationStatus, 'pending');
    assert.equal(body.data.acknowledgmentStatus, 'pending');
    evidence.reference = body.data.reference;
    const record = await ContactInquiry.findOne({ reference: evidence.reference });
    assert(record);
    assert.equal(record.notificationStatus, 'pending');
    assert.equal(record.get('acknowledgmentStatus'), 'pending');
    assert.equal(await ContactInquiry.countDocuments(), 1);
    evidence.persisted = true;
    evidence.pending = true;
  } else if (mode === 'retry') {
    await retryContactEmails();
    const record = await ContactInquiry.findOne({ reference: evidence.reference });
    assert.equal(record?.notificationStatus, 'sent');
    assert.equal(record?.get('acknowledgmentStatus'), 'sent');
    const inbox = await fetch('http://127.0.0.1:8025/api/v1/messages').then((r) => r.json());
    evidence.emailCount = inbox.messages.filter((v: { Subject: string }) =>
      v.Subject.includes(evidence.reference!),
    ).length;
    assert.equal(evidence.emailCount, 2);
    evidence.retrySent = true;
  } else throw new Error('Use submit or retry.');
  evidence.capturedAt = new Date().toISOString();
  await writeFile(path, JSON.stringify(evidence, null, 2) + '\n');
  console.log(
    `PASS: SMTP outage ${mode}; persisted reference retained and ${mode === 'submit' ? 'both email legs pending' : 'both pending email legs delivered to Mailpit'}.`,
  );
} finally {
  await db.disconnect();
}
