import './environment';
import { sendNotification } from '../src/lib/email';
const result = await sendNotification('local environment test', `DEV-${Date.now()}`);
console.log(
  `Local SMTP accepted test message: ${result.messageId}. Inspect Mailpit at http://localhost:8025.`,
);
