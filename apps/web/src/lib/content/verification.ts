import { z } from '@/lib/validation/runtime';
export const verifiedLine = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .refine((v) => !/[<>\u0000-\u001f]/.test(v), 'Use plain single-line text.');
export const verifiedText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .refine((v) => !/[<>\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v), 'Use plain text.');
export const verifiedFaqSchema = z
  .object({ question: verifiedLine(200).min(1), answer: verifiedText(1200).min(1) })
  .strict();
