import './environment';
import { z } from 'zod';
import { connectDb } from '../src/lib/db/connection';
import { EditorialUser } from '../src/models';
import { PrivateAccessAudit } from '../src/models/private-submissions';
const email = z.email().parse(process.env.PRIVATE_EDITOR_EMAIL).toLowerCase();
const purpose = z
  .enum(['recruitment', 'support', 'inquiry'])
  .parse(process.env.PRIVATE_ACCESS_PURPOSE);
const enabled = z.enum(['true', 'false']).parse(process.env.PRIVATE_ACCESS_ENABLED) === 'true';
const db = await connectDb();
try {
  const user = await EditorialUser.findOne({ email });
  if (!user) throw new Error('Existing editorial account is required.');
  await PrivateAccessAudit.create({
    actorId: user._id,
    reference: `permission:${purpose}`,
    action: `local-operator-${enabled ? 'grant' : 'revoke'}-for-target-account`,
  });
  user.set(`${purpose}Access`, enabled);
  await user.save();
  console.log('Confidential access updated. Target account and operator action were audited.');
} finally {
  await db.disconnect();
}
