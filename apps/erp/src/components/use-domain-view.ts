'use client';
import { useEffect, useState, useCallback } from 'react';
import { domainApi } from './domain-forms';
export function useDomainView<T>(area: string, path: string, enabled = true) {
  const [data, setData] = useState<T | null>(null),
    [error, setError] = useState(''),
    [epoch, setEpoch] = useState(0),
    [loaded, setLoaded] = useState('');
  const key = `${area}:${path}:${epoch}`;
  useEffect(() => {
    if (!enabled) return;
    let current = true;
    domainApi<T>(area, path)
      .then((v) => {
        if (current) {
          setData(v);
          setError('');
          setLoaded(key);
        }
      })
      .catch((e) => {
        if (current) {
          setData(null);
          setError((e as Error).message);
          setLoaded(key);
        }
      });
    return () => {
      current = false;
    };
  }, [area, path, key, enabled]);
  const reload = useCallback(() => setEpoch((n) => n + 1), []);
  return { data, error, loading: enabled && loaded !== key, reload };
}
