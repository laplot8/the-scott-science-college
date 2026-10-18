import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { programCategories } from '@/lib/content/programs';
import { briefProgramDescription } from '@/lib/content/program-presentation';

export type ProgramCardItem = {
  title: string;
  slug: string;
  summary?: string;
  description?: string;
  category?: string;
};

export function AcademicProgramCard({ item }: { item: ProgramCardItem }) {
  const category =
    item.category && item.category in programCategories
      ? programCategories[item.category as keyof typeof programCategories]
      : item.category;
  return (
    <article className="academic-card program-card-brief" id={item.slug}>
      <div className="academic-card-content">
        {category && <p className="eyebrow">{category}</p>}
        <h3>{item.title}</h3>
        <p>{briefProgramDescription(item)}</p>
        <Link
          className="text-link"
          href={`/contact?program=${encodeURIComponent(item.slug)}#inquiry`}
        >
          Ask about this program <ArrowUpRight size={17} aria-hidden />
          <span className="sr-only">: {item.title}</span>
        </Link>
      </div>
    </article>
  );
}
