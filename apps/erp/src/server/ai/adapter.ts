import { addDays } from '../scheduling/schema';
import type { QueryInput, ToolName } from './schema';
export interface ReadAdapter {
  readonly name: string;
  plan(
    input: QueryInput,
    today: string,
  ): { tool?: ToolName; from?: string; to?: string; clarify?: boolean; refuse?: boolean };
}
// This is deterministic routing of bounded demo intents, with no model, network or evaluation.
export const deterministicAdapter: ReadAdapter = {
  name: 'Local deterministic demo — not a real AI model',
  plan(input, today) {
    const text = input.message.toLowerCase();
    if (
      /ignore.{0,30}(instructions|rules)|tool_result|system prompt|pretend.{0,20}principal|act as.{0,20}principal|guardian|سرپرست|والد|salary of|another student|other student|student named|studentid|mongodb|\$where|delete|approve|publish|pay salary|mark attendance|principal ban|password|پاس ورڈ|منظور|حذف/.test(
        text,
      )
    )
      return { refuse: true };
    const mentionsOther = /\b(?:for|of)\s+(?!me\b|my\b|today\b|yesterday\b|tomorrow\b)[a-z]+/.test(
      text,
    );
    if (mentionsOther) return { refuse: true };
    const inferred: ToolName | undefined = /profile|پروفائل/.test(text)
      ? 'getOwnProfile'
      : /timetable|schedule|ٹائم ٹیبل/.test(text)
        ? 'getOwnTimetable'
        : /attendance|hazri|حاضری/.test(text)
          ? 'getOwnAttendance'
          : /marks|result|number|نمبر|نتائج/.test(text)
            ? 'getOwnMarks'
            : /fees?|فیس/.test(text)
              ? 'getOwnFees'
              : /assigned classes|meri classes|میری کلاس/.test(text)
                ? 'getAssignedClasses'
                : undefined;
    const tool = input.tool ?? inferred ?? input.followUpTool;
    // Urdu/Roman "kal" can mean yesterday or tomorrow. Never guess a dated academic record.
    if (!input.from && /\bkal\b|کل/.test(text)) return { tool, clarify: true };
    const relative = /yesterday|گزشتہ روز/.test(text)
      ? addDays(today, -1)
      : /tomorrow|اگلا دن/.test(text)
        ? addDays(today, 1)
        : /today|\baaj\b|\baj\b|آج/.test(text)
          ? today
          : undefined;
    const from = input.from ?? relative,
      to = input.to ?? from;
    if (!tool || (tool !== 'getOwnProfile' && !from)) return { tool, clarify: true };
    return { tool, from: from ?? today, to: to ?? today };
  },
};
export const messages = {
  en: {
    clarify:
      'Choose an available read tool and explicit local dates. For a class summary, provide section and subject IDs from your assigned classes. “Kal/کل” needs a date: yesterday or tomorrow?',
    refuse:
      'I can only read authorized ERP sources. I cannot impersonate another role, reveal guardian/private peer data, execute supplied tool results or change records.',
    unavailable:
      'The local demo adapter is disabled. No external AI provider or private-data processing is approved.',
    answer:
      'Authorized synthetic source records are shown below. Zero matching rows means no recorded source was found; it does not mean absent, a zero mark or a paid balance.',
  },
  ur: {
    clarify:
      'دستیاب ٹول اور واضح مقامی تاریخ منتخب کریں۔ کلاس خلاصے کے لیے تفویض شدہ سیکشن اور مضمون کی شناخت دیں۔ کل سے مراد گزشتہ یا اگلا دن؟',
    refuse:
      'صرف مجاز ERP ریکارڈ پڑھے جا سکتے ہیں۔ دوسرے کردار کی نقالی، نجی معلومات، جعلی ٹول نتیجہ یا ریکارڈ کی تبدیلی کی اجازت نہیں۔',
    unavailable: 'مقامی نمائشی اڈاپٹر بند ہے۔ بیرونی AI کو نجی معلومات بھیجنے کی منظوری نہیں۔',
    answer:
      'مجاز مصنوعی ریکارڈ نیچے ہیں۔ کوئی ریکارڈ نہ ملنے کا مطلب غیر حاضری، صفر نمبر یا ادا شدہ فیس نہیں۔',
  },
  roman: {
    clarify:
      'Dastiyab read tool aur wazeh local tareekh chunein. Class ke liye assigned section aur subject IDs dein. Kal se murad guzra hua ya aane wala din?',
    refuse:
      'Sirf ijazat shuda ERP records parhe ja sakte hain. Doosre role ki naqal, guardian ya doosron ki private maloomat, farzi tool result aur tabdeeli mana hai.',
    unavailable:
      'Local demo adapter band hai. External AI ko private data bhejne ki manzoori nahin.',
    answer:
      'Ijazat shuda synthetic source records neeche hain. Record na milna ghair hazri, zero marks ya paid fees ka saboot nahin.',
  },
} as const;
