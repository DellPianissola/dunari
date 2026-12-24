import { useCallback, useState } from 'react';
import { errorMessage } from './client';

export interface Request {
  busy: boolean;
  error: string | null;
  run<T>(
    request: () => Promise<T>,
    done?: (result: T) => void,
  ): Promise<boolean>;
}

export function useRequest(startsBusy = false): Request {
  const [busy, setBusy] = useState(startsBusy);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(
    async <T>(request: () => Promise<T>, done?: (result: T) => void) => {
      setBusy(true);
      setError(null);
      try {
        const result = await request();
        done?.(result);
        return true;
      } catch (failure) {
        setError(errorMessage(failure));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [],
  );

  return { busy, error, run };
}
