import Link from 'next/link';
import { approvedFaqs } from '@/repositories/website-records';
import { Accordion } from '@/components/ui/accordion';
import { RetryPanel } from '@/components/ui/site-feedback';

export async function FaqPreview() {
  let items: Awaited<ReturnType<typeof approvedFaqs>> | null;
  try {
    items = await approvedFaqs();
  } catch {
    items = null;
  }
  if (!items) return <RetryPanel title="Questions are temporarily unavailable" />;
  return items.length ? (
    <Accordion
      items={items.slice(0, 4).map((item) => ({
        id: `faq-${item.slug}`,
        title: item.title,
        content: (
          <>
            <p>{item.answer}</p>
            <Link href={`/faq?question=${item.slug}#question-${item.slug}`}>Read this answer</Link>
          </>
        ),
      }))}
    />
  ) : (
    <p>
      Answers are being reviewed. <Link href="/contact">Ask the college</Link> about your
      circumstances.
    </p>
  );
}
