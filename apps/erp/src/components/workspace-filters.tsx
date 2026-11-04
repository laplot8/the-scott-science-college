'use client';
import { useEffect, useRef } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Field } from './domain-forms';
// Only caller-declared non-secret read filters enter history. Mutation bodies,
// credentials, confirmations and download grants never pass through this hook.
export function useWorkspaceFilters(keys: readonly string[]) {
  const params = useSearchParams(),
    router = useRouter(),
    pathname = usePathname(),
    values = new URLSearchParams();
  for (const key of keys) {
    const value = params.get(key);
    if (value) values.set(key, value);
  }
  const query = values.size ? `?${values}` : '';
  function write(next: URLSearchParams) {
    const safe = new URLSearchParams();
    for (const key of keys) {
      const value = next.get(key);
      if (value) safe.set(key, value);
    }
    const url = pathname + (safe.size ? `?${safe}` : '');
    if (url !== window.location.pathname + window.location.search)
      router.push(url, { scroll: false });
  }
  function update(patch: Record<string, string | number | null>) {
    const next = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(patch)) {
      if (value === null || value === '') next.delete(key);
      else next.set(key, String(value));
    }
    write(next);
  }
  return { values, query, update, setQuery: (next: string) => write(new URLSearchParams(next)) };
}
export function SearchField({
  label,
  name,
  value,
  onValue,
}: {
  label: string;
  name: string;
  value: string;
  onValue: (value: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null),
    timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined),
    requested = useRef(value);
  function commit(next: string) {
    if (next === requested.current) return;
    requested.current = next;
    onValue(next);
  }
  useEffect(() => {
    requested.current = value;
    clearTimeout(timer.current);
    if (input.current && input.current.value !== value) input.current.value = value;
  }, [value]);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <Field name={name} label={label}>
      <input
        ref={input}
        type="search"
        name={name}
        defaultValue={value}
        maxLength={80}
        onChange={(e) => {
          const next = e.target.value;
          clearTimeout(timer.current);
          timer.current = setTimeout(() => commit(next), 300);
        }}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
          clearTimeout(timer.current);
          // Form-backed consumers submit their current fields through the native form event.
          if (!e.currentTarget.form) {
            e.preventDefault();
            commit(e.currentTarget.value);
          }
        }}
      />
    </Field>
  );
}
