import { useState } from 'react';

interface Editing<T> {
  open: boolean;
  target: T | null;
}

export function useEditing<T>() {
  const [state, setState] = useState<Editing<T>>({
    open: false,
    target: null,
  });

  return {
    ...state,
    edit: (target: T | null) => setState({ open: true, target }),
    close: () => setState((current) => ({ ...current, open: false })),
  };
}
