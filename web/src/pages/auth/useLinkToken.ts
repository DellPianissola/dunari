import { useEffect, useState } from 'react';
import { tokenFromFragment } from '@dunari/core/lib/accountLinks';
import { clearFragment } from '../../routes';

export function useLinkToken(): string | null {
  const [token] = useState(() => tokenFromFragment(window.location.hash));
  useEffect(clearFragment, []);
  return token;
}
