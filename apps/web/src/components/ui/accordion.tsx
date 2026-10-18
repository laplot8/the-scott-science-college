import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
export function Accordion({ items }: { items: { title: string; content: ReactNode }[] }) {
  return (
    <div className="accordion">
      {items.map((item) => (
        <details key={item.title}>
          <summary>
            {item.title}
            <ChevronDown size={20} aria-hidden />
          </summary>
          <div className="accordion-body">{item.content}</div>
        </details>
      ))}
    </div>
  );
}
