import 'server-only';
import nodemailer from 'nodemailer';
import { env } from '../env';
export function emailTemplate(kind: string, reference: string) {
  return {
    subject: `Website ${kind}: ${reference}`,
    text: `A website ${kind} was received.\nReference: ${reference}\nReview through authorized website administration.\nNo personal information is included in this notification.`,
  };
}
export async function sendPrivateEmail(to: string, content: { subject: string; text: string }) {
  const e = env();
  const transport = nodemailer.createTransport({
    host: e.SMTP_HOST,
    port: e.SMTP_PORT,
    secure: e.SMTP_SECURE,
    ...(e.SMTP_USER ? { auth: { user: e.SMTP_USER, pass: e.SMTP_PASSWORD } } : {}),
    connectionTimeout: 3000,
    greetingTimeout: 3000,
    socketTimeout: 5000,
  });
  try {
    return await transport.sendMail({
      from: e.EMAIL_FROM,
      to,
      ...content,
    });
  } finally {
    transport.close();
  }
}
const send = sendPrivateEmail;
export async function sendNotification(kind: string, reference: string) {
  return send(env().EDITORIAL_EMAIL, emailTemplate(kind, reference));
}
export async function sendAcknowledgment(email: string, reference: string) {
  return send(email, {
    subject: `Inquiry received: ${reference}`,
    text: `Your website inquiry has been saved.\nReference: ${reference}\nKeep this reference for follow-up. This is a receipt, not an admission decision or a promised response time.\nFor your privacy, your message and other personal details are not repeated here.`,
  });
}
export async function sendAdmissionAcknowledgment(email: string, reference: string) {
  return send(email, {
    subject: `Application received: ${reference}`,
    text: `Your application has been saved.\nReference: ${reference}\nThis receipt is not an admission decision or a reserved place.\nTrack securely at ${new URL('/admissions/track', env().APP_URL)} using this reference and a code sent to this email. No identity or academic record is included in this message.`,
  });
}
export async function sendAdmissionCode(email: string, code: string) {
  return send(email, {
    subject: 'Your application tracking code',
    text: `Your one-time application tracking code is: ${code}\nIt expires in 10 minutes and only works in the browser that requested it. Do not share it. If you did not request this code, ignore this email. No applicant record is included.`,
  });
}
