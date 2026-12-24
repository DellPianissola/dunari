import { useCallback, useState } from 'react';
import { useRequest } from '../api/useRequest';

export interface AccountRequest<Input extends unknown[]> {
  busy: boolean;
  done: boolean;
  error: string | null;
  send(...input: Input): Promise<boolean>;
}

export function useAccountRequest<Input extends unknown[]>(
  request: (...input: Input) => Promise<void>,
): AccountRequest<Input> {
  const { busy, error, run } = useRequest();
  const [done, setDone] = useState(false);

  const send = useCallback(
    (...input: Input) =>
      run(
        () => request(...input),
        () => setDone(true),
      ),
    [request, run],
  );

  return { busy, done, error, send };
}
