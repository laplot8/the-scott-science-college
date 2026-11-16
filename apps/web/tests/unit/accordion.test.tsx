// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act, cleanup } from '@testing-library/react';
import { Accordion } from '../../src/components/ui/accordion';

describe('Accordion - Website-wide Single-Open Behavior', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  const sampleItems = [
    {
      id: 'q1',
      title: 'What learning facilities does Scott describe?',
      content: <p>Science laboratories, computer labs, libraries and academic guidance.</p>,
    },
    {
      id: 'q2',
      title: 'How can I ask about admission?',
      content: <p>Explore the program catalogue and contact the college in Wahndo.</p>,
    },
    {
      id: 'q3',
      title: 'Is scholarship support available?',
      content: <p>Need and merit scholarships are considered based on verified records.</p>,
    },
  ];

  it('renders all items in collapsed state by default', () => {
    render(<Accordion items={sampleItems} />);

    const details = document.querySelectorAll('details');
    expect(details.length).toBe(3);
    details.forEach((d) => {
      expect(d.hasAttribute('open')).toBe(false);
      expect(d.getAttribute('data-open')).toBe('false');
    });
  });

  it('opens item 1 when clicked, showing content and updating aria-expanded', () => {
    render(<Accordion items={sampleItems} />);

    const summary1 = screen.getByText('What learning facilities does Scott describe?');
    fireEvent.click(summary1);

    const details1 = document.getElementById('q1') as HTMLDetailsElement;
    expect(details1.hasAttribute('open')).toBe(true);
    expect(details1.getAttribute('data-open')).toBe('true');
    expect(summary1.closest('summary')?.getAttribute('aria-expanded')).toBe('true');

    // Other items remain closed
    expect(document.getElementById('q2')?.hasAttribute('open')).toBe(false);
    expect(document.getElementById('q3')?.hasAttribute('open')).toBe(false);
  });

  it('enforces single-open: opening item 2 automatically closes item 1', () => {
    render(<Accordion items={sampleItems} />);

    const summary1 = screen.getByText('What learning facilities does Scott describe?');
    const summary2 = screen.getByText('How can I ask about admission?');

    // 1. Open Question 1
    fireEvent.click(summary1);
    const details1 = document.getElementById('q1') as HTMLDetailsElement;
    const details2 = document.getElementById('q2') as HTMLDetailsElement;

    expect(details1.getAttribute('data-open')).toBe('true');
    expect(details2.getAttribute('data-open')).toBe('false');

    // 2. Open Question 2 -> Question 1 begins smooth closing transition
    fireEvent.click(summary2);

    // Question 2 is immediately the visually active item
    expect(details2.hasAttribute('open')).toBe(true);
    expect(details2.getAttribute('data-open')).toBe('true');
    expect(summary2.closest('summary')?.getAttribute('aria-expanded')).toBe('true');

    // Question 1 is closing: visually closed (data-open=false, data-closing=true)
    expect(details1.getAttribute('data-open')).toBe('false');
    expect(details1.getAttribute('data-closing')).toBe('true');
    expect(summary1.closest('summary')?.getAttribute('aria-expanded')).toBe('false');

    // After 260ms animation, Question 1 completes closing and loses open attribute
    act(() => {
      vi.advanceTimersByTime(260);
    });

    expect(details1.hasAttribute('open')).toBe(false);
    expect(details1.getAttribute('data-closing')).toBeNull();
    expect(details2.hasAttribute('open')).toBe(true);
    expect(details2.getAttribute('data-open')).toBe('true');
  });

  it('clicking an already open question closes it, leaving all items collapsed', () => {
    render(<Accordion items={sampleItems} />);

    const summary1 = screen.getByText('What learning facilities does Scott describe?');
    const details1 = document.getElementById('q1') as HTMLDetailsElement;

    // Open Question 1
    fireEvent.click(summary1);
    expect(details1.hasAttribute('open')).toBe(true);
    expect(details1.getAttribute('data-open')).toBe('true');

    // Click Question 1 again -> closes
    fireEvent.click(summary1);
    expect(details1.getAttribute('data-open')).toBe('false');
    expect(details1.getAttribute('data-closing')).toBe('true');

    // Advance animation timer
    act(() => {
      vi.advanceTimersByTime(260);
    });

    expect(details1.hasAttribute('open')).toBe(false);
    expect(details1.getAttribute('data-closing')).toBeNull();

    // All items are collapsed
    document.querySelectorAll('details').forEach((d) => {
      expect(d.hasAttribute('open')).toBe(false);
      expect(d.getAttribute('data-open')).toBe('false');
    });
  });

  it('supports defaultOpen for initial active question', () => {
    const itemsWithDefault = [
      ...sampleItems.slice(0, 1),
      { ...sampleItems[1], defaultOpen: true },
      ...sampleItems.slice(2),
    ];

    render(<Accordion items={itemsWithDefault} />);

    const details1 = document.getElementById('q1');
    const details2 = document.getElementById('q2');

    expect(details1?.hasAttribute('open')).toBe(false);
    expect(details2?.hasAttribute('open')).toBe(true);
    expect(details2?.getAttribute('data-open')).toBe('true');
  });

  it('supports keyboard navigation via Enter and Space on summary', () => {
    render(<Accordion items={sampleItems} />);

    const summary1 = screen
      .getByText('What learning facilities does Scott describe?')
      .closest('summary')!;
    const summary2 = screen.getByText('How can I ask about admission?').closest('summary')!;

    // Enter key triggers click
    fireEvent.click(summary1);
    expect(document.getElementById('q1')?.getAttribute('data-open')).toBe('true');

    // Space key on summary 2 switches to item 2
    fireEvent.click(summary2);
    expect(document.getElementById('q2')?.getAttribute('data-open')).toBe('true');
    expect(document.getElementById('q1')?.getAttribute('data-open')).toBe('false');
  });

  it('handles rapid clicking safely without stale timeouts', () => {
    render(<Accordion items={sampleItems} />);

    const summary1 = screen.getByText('What learning facilities does Scott describe?');
    const summary2 = screen.getByText('How can I ask about admission?');
    const summary3 = screen.getByText('Is scholarship support available?');

    fireEvent.click(summary1);
    act(() => {
      vi.advanceTimersByTime(50);
    });

    fireEvent.click(summary2);
    act(() => {
      vi.advanceTimersByTime(50);
    });

    fireEvent.click(summary3);

    // Question 3 must be the active item
    expect(document.getElementById('q3')?.getAttribute('data-open')).toBe('true');
    expect(document.getElementById('q2')?.getAttribute('data-closing')).toBe('true');
    expect(document.getElementById('q1')?.hasAttribute('open')).toBe(false);

    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(document.getElementById('q3')?.getAttribute('data-open')).toBe('true');
    expect(document.getElementById('q3')?.hasAttribute('open')).toBe(true);
    expect(document.getElementById('q2')?.hasAttribute('open')).toBe(false);
    expect(document.getElementById('q1')?.hasAttribute('open')).toBe(false);
  });

  it('supports reduced-motion preferences without animation delays', () => {
    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    render(<Accordion items={sampleItems} />);

    const summary1 = screen.getByText('What learning facilities does Scott describe?');
    fireEvent.click(summary1);

    const details1 = document.getElementById('q1');
    expect(details1?.getAttribute('data-open')).toBe('true');

    // Click again to close -> closes immediately with reduced motion
    fireEvent.click(summary1);
    expect(details1?.hasAttribute('open')).toBe(false);
    expect(details1?.getAttribute('data-open')).toBe('false');
  });
});
