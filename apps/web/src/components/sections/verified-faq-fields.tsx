'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { FormField, TextField, Textarea } from '@/components/ui/primitives';
export function readFaqFields(form: FormData) {
  const answers = form.getAll('faqAnswer');
  return form
    .getAll('faqQuestion')
    .map((value, index) => ({
      question: String(value).trim(),
      answer: String(answers[index] ?? '').trim(),
    }))
    .filter((v) => v.question || v.answer);
}
export function VerifiedFaqFields({
  initial = [],
}: {
  initial?: { question: string; answer: string }[];
}) {
  const [count, setCount] = useState(Math.max(initial.length, 1));
  return (
    <fieldset className="verified-faq-editor">
      <legend>Verified FAQs</legend>
      <p>
        Leave both fields empty to omit an FAQ. Up to 12 questions; answers must be approved with
        the page.
      </p>
      {Array.from({ length: count }, (_, index) => (
        <div key={index}>
          <FormField id={`faq-question-${index}`} label={`FAQ ${index + 1} question`}>
            <TextField
              id={`faq-question-${index}`}
              name="faqQuestion"
              maxLength={200}
              defaultValue={initial[index]?.question}
            />
          </FormField>
          <FormField id={`faq-answer-${index}`} label={`FAQ ${index + 1} answer`}>
            <Textarea
              id={`faq-answer-${index}`}
              name="faqAnswer"
              maxLength={1200}
              rows={3}
              defaultValue={initial[index]?.answer}
            />
          </FormField>
        </div>
      ))}
      {count < 12 && (
        <Button type="button" variant="outline" onClick={() => setCount((v) => v + 1)}>
          Add FAQ
        </Button>
      )}
    </fieldset>
  );
}
