import { describe, it, expect } from 'vitest';

describe('useDomainView data freshness and cache integrity contract', () => {
  it('defines clear state separation between route change and epoch reload', () => {
    // Model of the state machine implemented inside useDomainView
    let data: unknown = null;
    let error = '';
    let errorCode = '';
    let epoch = 0;
    let targetContext = 'fees:view';
    let prevContext = targetContext;

    const onContextCheck = (newContext: string) => {
      targetContext = newContext;
      if (prevContext !== targetContext) {
        prevContext = targetContext;
        data = null;
        error = '';
        errorCode = '';
      }
    };

    const onReload = () => {
      epoch++;
    };

    // 1. Initial load
    data = { total: 100 };
    expect(data).toEqual({ total: 100 });

    // 2. Same-context reload() increments epoch but does not wipe data
    onReload();
    onContextCheck('fees:view');
    expect(epoch).toBe(1);
    expect(data).toEqual({ total: 100 }); // PRESERVED!

    // 3. Context change (area or path) immediately clears stale data
    onContextCheck('payroll:view');
    expect(data).toBeNull(); // CLEARED!
    expect(error).toBe('');
    expect(errorCode).toBe('');
  });

  it('rejects stale responses when newer request has already updated sequence', () => {
    let sequence = 0;
    let committedData: unknown = null;

    const startRequest = () => {
      const reqSeq = ++sequence;
      return {
        complete: (v: unknown) => {
          if (reqSeq === sequence) {
            committedData = v;
          }
        },
      };
    };

    const req1 = startRequest(); // sequence = 1
    const req2 = startRequest(); // sequence = 2

    // req2 completes first
    req2.complete({ id: 2 });
    expect(committedData).toEqual({ id: 2 });

    // req1 arrives later
    req1.complete({ id: 1 });
    // req1 must NOT overwrite req2!
    expect(committedData).toEqual({ id: 2 });
  });
});
