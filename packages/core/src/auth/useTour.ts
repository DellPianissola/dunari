import { useCallback, useEffect, useState } from 'react';
import { coreConfig } from '../runtime';
import { useAuth } from './AuthContext';

const SEEN = '1';

export const tourKey = (userId: string) => `tour:${userId}`;

export interface Tour {
  open: boolean;
  start(): void;
  finish(): void;
}

export function useTour(): Tour {
  const userId = useAuth().user?.id;
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    const read =
      coreConfig().preferences?.read(tourKey(userId)) ?? Promise.resolve(null);
    void read
      .catch(() => null)
      .then((value) => {
        if (alive && value !== SEEN) setOpen(true);
      });
    return () => {
      alive = false;
    };
  }, [userId]);

  const start = useCallback(() => setOpen(true), []);
  const finish = useCallback(() => {
    setOpen(false);
    if (!userId) return;
    void coreConfig()
      .preferences?.write(tourKey(userId), SEEN)
      .catch(() => undefined);
  }, [userId]);

  return { open, start, finish };
}
