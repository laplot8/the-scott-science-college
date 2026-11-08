'use client';
import { useEffect, useState, useCallback } from 'react';
import { domainApi, DomainRequestError } from './domain-forms';
export function useDomainView<T>(area: string, path: string, enabled = true) {
  const [data, setData] = useState<T | null>(null),
    [error, setError] = useState(''),
    [errorCode, setErrorCode] = useState(''),
    [epoch, setEpoch] = useState(0),
    [loaded, setLoaded] = useState('');
  const key = `${area}:${path}:${epoch}`;
  useEffect(() => {
    if (!enabled) return;
    let current = true;
    const controller = new AbortController();
    domainApi<T>(area, path, undefined, undefined, 'GET', undefined, controller.signal)
      .then((v) => {
        if (current) {
          setData(v);
          setError('');
          setErrorCode('');
          setLoaded(key);
        }
      })
      .catch((e) => {
        if (current) {
          setData(null);
          setError((e as Error).message);
          setErrorCode(e instanceof DomainRequestError ? e.code : '');
          setLoaded(key);
        }
      });
    return () => {
      current = false;
      controller.abort();
    };
  }, [area, path, key, enabled]);
  const reload = useCallback(() => setEpoch((n) => n + 1), []);
  return { data, error, errorCode, loading: enabled && loaded !== key, reload };
}
