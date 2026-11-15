'use client';
import { useEffect, useState, useCallback, useRef } from 'react';
import { domainApi, DomainRequestError } from './domain-forms';

export function useDomainView<T>(area: string, path: string, enabled = true) {
  const [data, setData] = useState<T | null>(null),
    [error, setError] = useState(''),
    [errorCode, setErrorCode] = useState(''),
    [epoch, setEpoch] = useState(0),
    [loaded, setLoaded] = useState('');

  const targetContext = `${area}:${path}`;
  const [prevContext, setPrevContext] = useState(targetContext);
  const sequenceRef = useRef(0);

  // Clear stale data when context (area or path) changes, but preserve during same-context reload
  if (prevContext !== targetContext) {
    setPrevContext(targetContext);
    setData(null);
    setError('');
    setErrorCode('');
  }

  const key = `${area}:${path}:${epoch}`;

  useEffect(() => {
    if (!enabled) return;
    const reqSeq = ++sequenceRef.current;
    const controller = new AbortController();

    domainApi<T>(area, path, undefined, undefined, 'GET', undefined, controller.signal)
      .then((v) => {
        if (reqSeq === sequenceRef.current) {
          setData(v);
          setError('');
          setErrorCode('');
          setLoaded(key);
        }
      })
      .catch((e) => {
        if (reqSeq === sequenceRef.current) {
          setData(null);
          setError((e as Error).message);
          setErrorCode(e instanceof DomainRequestError ? e.code : '');
          setLoaded(key);
        }
      });

    return () => {
      controller.abort();
    };
  }, [area, path, key, enabled]);

  const reload = useCallback(() => setEpoch((n) => n + 1), []);
  const current = enabled && loaded === key;

  return {
    data,
    error: current ? error : '',
    errorCode: current ? errorCode : '',
    loading: enabled && !current,
    reload,
  };
}
